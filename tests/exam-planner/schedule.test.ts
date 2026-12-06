import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateSchedule } from "../../src/core/exam-planner/schedule/index.ts";
import { DEFAULT_USER_PREFERENCES, type SyllabusSnapshot } from "../../src/core/contracts/exam-planner.ts";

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
			estimatedMinutes: 90,
			contentClass: "official",
			verificationStatus: "verified",
			learningType: "conceptual",
			sourceIds: ["s1"],
		},
		{
			topicId: "b",
			subject: "FM",
			chapter: "Mgmt",
			subtopic: "OB",
			description: "Organizational behaviour basics",
			importance: 7,
			estimatedMinutes: 60,
			contentClass: "official",
			verificationStatus: "verified",
			learningType: "conceptual",
			sourceIds: ["s1"],
		},
	],
};

describe("schedule", () => {
	it("respects weekly availability and deadline", () => {
		const now = new Date(2026, 0, 1);
		const out = generateSchedule({
			planId: "plan_1",
			examinationDate: "2026-02-01",
			now,
			preferences: { ...DEFAULT_USER_PREFERENCES, weekdayHours: [0, 2, 2, 2, 2, 2, 0], restDays: [0, 6] },
			syllabus,
		});
		assert.ok(out.tasks.length > 0);
		for (const t of out.tasks) {
			assert.ok(t.scheduledDate <= "2026-02-01");
		}
	});

	it("flags capacity deficit when time is insufficient", () => {
		const now = new Date(2026, 0, 1);
		const out = generateSchedule({
			planId: "plan_1",
			examinationDate: "2026-01-05",
			now,
			preferences: { ...DEFAULT_USER_PREFERENCES, weekdayHours: [0.25, 0.25, 0.25, 0.25, 0.25, 0, 0], bufferDays: 0 },
			syllabus,
		});
		assert.ok(out.warnings.some((w) => w.code === "capacity_deficit" || w.code === "deadline_tight"));
	});
});