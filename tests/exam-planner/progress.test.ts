import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeProgressMetrics, planHasTimetable } from "../../src/core/exam-planner/progress.ts";
import type { StudyTask } from "../../src/core/contracts/exam-planner.ts";

describe("progress", () => {
	it("computes completion percentage", () => {
		const tasks: StudyTask[] = [
			{
				id: "1",
				taskKey: "k1",
				syllabusTopicId: "a",
				scheduledDate: "2026-01-01",
				subject: "X",
				title: "T1",
				description: "",
				estimatedMinutes: 30,
				taskType: "learn",
				status: "completed",
			},
			{
				id: "2",
				taskKey: "k2",
				syllabusTopicId: "b",
				scheduledDate: "2026-01-02",
				subject: "X",
				title: "T2",
				description: "",
				estimatedMinutes: 30,
				taskType: "learn",
				status: "pending",
			},
		];
		const m = computeProgressMetrics(tasks);
		assert.equal(m.completionPercent, 50);
		assert.equal(m.completedTasks, 1);
		assert.equal(m.pendingTasks, 1);
	});

	it("handles empty plan safely", () => {
		const m = computeProgressMetrics([]);
		assert.equal(m.totalTasks, 0);
		assert.equal(m.completionPercent, 0);
	});

	it("detects timetable presence", () => {
		assert.equal(planHasTimetable({ tasks: [], planningStatus: "complete" }), false);
		assert.equal(
			planHasTimetable({
				tasks: [{ id: "1" } as StudyTask],
				planningStatus: "complete",
			}),
			true,
		);
	});
});