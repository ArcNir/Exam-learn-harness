import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { buildEvidenceBundle } from "../../src/core/exam-planner/research/evidence.ts";
import { heuristicSyllabusFromDefinition } from "../../src/core/exam-planner/research/heuristic-syllabus.ts";
import { RBI_GRADE_B_DEFINITION } from "../../src/core/exam-planner/definitions/rbi-grade-b.ts";

let tmp: string;

describe("planning pipeline", () => {
	before(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lh-plan-"));
		process.env.LH_DATA_DIR = tmp;
	});

	after(() => {
		fs.rmSync(tmp, { recursive: true, force: true });
		delete process.env.LH_DATA_DIR;
	});

	it("generates and regenerates timetable without new research", async () => {
		const { createExam } = await import("../../src/server/time-till-exams.ts");
		const { createExamPlan, getPlan } = await import("../../src/server/exam-planner/service.ts");
		const { runTimetableGeneration } = await import("../../src/server/exam-planner/planning-pipeline.ts");
		const { stores } = await import("../../src/server/stores.ts");

		const exam = createExam({ name: "RBI Grade B 2027", examDate: "2027-08-15", priority: "serious" });
		const plan0 = createExamPlan(exam as never);
		assert.ok(!("error" in plan0));
		const evidence = buildEvidenceBundle(
			[{ title: "Syllabus", url: "https://www.rbi.org.in/", snippet: "ESI and FM" }],
			new Date().toISOString(),
		);
		const { syllabus, validationReport } = heuristicSyllabusFromDefinition(RBI_GRADE_B_DEFINITION, evidence, 1);
		const withSyllabus = stores.examPlannerStore.savePlan({
			...plan0,
			syllabus,
			validationReport,
			researchStatus: "complete",
			validationStatus: "incomplete",
			revision: plan0.revision + 1,
		});
		assert.equal(withSyllabus.ok, true);
		const run1 = stores.examPlannerRunStore.createRun({
			planId: plan0.id,
			kind: "timetable_generate",
			phase: "collecting",
			status: "running",
			lockToken: "t1",
		});
		runTimetableGeneration(plan0.id, run1.id, false);
		const afterGen = getPlan(plan0.id);
		assert.ok((afterGen?.tasks.length ?? 0) > 0);
		const completed = afterGen!.tasks[0]!;
		stores.examPlannerStore.savePlan({
			...afterGen!,
			tasks: [{ ...completed, status: "completed" as const, completionTimestamp: new Date().toISOString() }],
			revision: afterGen!.revision + 1,
		});
		const run2 = stores.examPlannerRunStore.createRun({
			planId: plan0.id,
			kind: "timetable_regenerate",
			phase: "collecting",
			status: "running",
			lockToken: "t2",
		});
		runTimetableGeneration(plan0.id, run2.id, true);
		const afterRegen = getPlan(plan0.id);
		assert.ok(afterRegen?.tasks.some((t) => t.status === "completed"));
		// research version unchanged
		assert.equal(afterRegen?.researchVersion, 0);
	});
});