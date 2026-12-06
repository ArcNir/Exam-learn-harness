import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type { SearchHit, SearchProvider } from "../../src/core/search.ts";

let tmp: string;

describe("research pipeline integration", () => {
	before(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lh-research-"));
		process.env.LH_DATA_DIR = tmp;
	});

	after(() => {
		fs.rmSync(tmp, { recursive: true, force: true });
		delete process.env.LH_DATA_DIR;
	});

	it("runs research with mock search provider", async () => {
		const { createExam } = await import("../../src/server/time-till-exams.ts");
		const { createExamPlan, getPlan } = await import("../../src/server/exam-planner/service.ts");
		const { startResearchRun, runExamResearchPipeline } = await import("../../src/server/exam-planner/research-pipeline.ts");
		const { stores } = await import("../../src/server/stores.ts");

		const exam = createExam({ name: "RBI Grade B 2027", examDate: "2027-07-01", priority: "very-serious" });
		assert.ok(!("error" in exam));
		const plan = createExamPlan(exam);
		assert.ok(!("error" in plan));
		const mockSearch: SearchProvider = {
			id: "tavily",
			async search(): Promise<SearchHit[]> {
				return [
					{
						title: "RBI Grade B Syllabus",
						url: "https://www.rbi.org.in/grade-b",
						snippet: "Phase I includes Economic and Social Issues, Finance and Management.",
					},
				];
			},
		};
		const run = startResearchRun(plan.id);
		assert.ok(!("error" in run));
		await runExamResearchPipeline(plan.id, run.id, { search: () => mockSearch, useLlm: false });
		const updated = getPlan(plan.id);
		assert.ok(updated?.syllabus);
		assert.ok((updated?.syllabus?.topics.length ?? 0) > 0);
		const runDone = stores.examPlannerRunStore.getRun(run.id);
		assert.equal(runDone?.status, "complete");
	});
});