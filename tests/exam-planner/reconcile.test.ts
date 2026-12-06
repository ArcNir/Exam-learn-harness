import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reconcileTimetable } from "../../src/core/exam-planner/reconcile.ts";
import { DEFAULT_USER_PREFERENCES, type StudyTask, type SyllabusSnapshot } from "../../src/core/contracts/exam-planner.ts";

const syllabus: SyllabusSnapshot = {
	version: 1,
	createdAt: new Date().toISOString(),
	sources: [],
	topics: [
		{
			topicId: "a",
			subject: "ESI",
			chapter: "Economy",
			subtopic: "GDP",
			description: "Growth concepts",
			importance: 9,
			estimatedMinutes: 60,
			contentClass: "official",
			verificationStatus: "verified",
			learningType: "conceptual",
			sourceIds: ["s1"],
		},
	],
};

describe("reconcile", () => {
	it("preserves completed tasks on regenerate", () => {
		const completed: StudyTask = {
			id: "t_done",
			taskKey: "tk_done",
			syllabusTopicId: "a",
			scheduledDate: "2026-01-02",
			subject: "ESI",
			title: "Done",
			description: "done",
			estimatedMinutes: 60,
			taskType: "learn",
			status: "completed",
			completionTimestamp: "2026-01-02T10:00:00.000Z",
		};
		const out = reconcileTimetable({
			planId: "plan_1",
			examinationDate: "2026-03-01",
			now: new Date(2026, 0, 5),
			preferences: DEFAULT_USER_PREFERENCES,
			syllabus,
			priorTasks: [completed],
		});
		assert.ok(out.tasks.some((t) => t.id === "t_done" && t.status === "completed"));
		assert.ok(out.preservedCompleted >= 1);
	});
});