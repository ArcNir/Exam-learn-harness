import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

let tmp: string;

describe("exam planner stores", () => {
	before(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lh-exam-"));
		process.env.LH_DATA_DIR = tmp;
	});

	after(() => {
		fs.rmSync(tmp, { recursive: true, force: true });
		delete process.env.LH_DATA_DIR;
	});

	it("saves exam and plan with revision conflict", async () => {
		const { examStore } = await import("../src/store/exams.ts");
		const { examPlannerStore } = await import("../src/store/exam-planner.ts");
		const now = new Date().toISOString();
		examStore.saveExam({
			id: "exam_test_1",
			name: "RBI Grade B 2027",
			examDate: "2027-06-01",
			priority: "very-serious",
			createdAt: now,
			updatedAt: now,
			version: 1,
		});
		assert.ok(examStore.getExam("exam_test_1"));
		const plan = {
			id: "eplan_test_1",
			eventId: "exam_test_1",
			examinationKey: "rbi-grade-b",
			examinationName: "RBI Grade B 2027",
			examinationDate: "2027-06-01",
			dateConfidence: "official" as const,
			researchStatus: "idle" as const,
			validationStatus: "idle" as const,
			planningStatus: "idle" as const,
			researchVersion: 0,
			timetableVersion: 0,
			revision: 0,
			userPreferences: {
				weekdayHours: [2, 2, 2, 2, 2, 4, 4],
				restDays: [0] as const,
				preparationLevel: "beginner" as const,
				completedTopicIds: [],
				includeRevision: true,
				includeMockTests: true,
				bufferDays: 3,
			},
			tasks: [],
			weeklyTargets: [],
			scheduleWarnings: [],
			generation: {},
			createdAt: now,
			updatedAt: now,
			version: 1,
		};
		const saved = examPlannerStore.savePlan(plan);
		assert.equal(saved.ok, true);
		examPlannerStore.savePlan({ ...plan, revision: 1 });
		const conflict = examPlannerStore.savePlan({ ...plan, revision: 5 }, 0);
		assert.equal(conflict.ok, false);
		if (!conflict.ok) assert.equal(conflict.reason, "conflict");
	});
});