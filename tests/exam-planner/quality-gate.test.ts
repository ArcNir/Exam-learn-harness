import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { assessSyllabusQuality } from "../../src/core/exam-planner/research/quality-gate.ts";
import { RBI_GRADE_B_DEFINITION } from "../../src/core/exam-planner/definitions/rbi-grade-b.ts";
import type { SyllabusSnapshot } from "../../src/core/contracts/exam-planner.ts";

const baseSyllabus: SyllabusSnapshot = {
	version: 1,
	createdAt: new Date().toISOString(),
	sources: [],
	topics: [
		{
			topicId: "t1",
			subject: "Finance",
			chapter: "Banking",
			subtopic: "CRR",
			description: "Cash reserve ratio",
			importance: 8,
			estimatedMinutes: 60,
			contentClass: "official",
			verificationStatus: "verified",
			learningType: "conceptual",
			sourceIds: ["s1"],
		},
	],
};

describe("quality gate", () => {
	it("does not mark complete when official topics lack sources", () => {
		const topic = baseSyllabus.topics[0]!;
		const syllabus: SyllabusSnapshot = {
			...baseSyllabus,
			topics: [{ ...topic, sourceIds: [] }],
		};
		const r = assessSyllabusQuality(RBI_GRADE_B_DEFINITION, syllabus, {
			majorSections: RBI_GRADE_B_DEFINITION.stages[0]!.officialSectionLabels.map((label, i) => ({
				sectionId: `s${i}`,
				label,
				covered: i === 0,
				sourceIds: [],
			})),
			missingTopics: [],
			conflictingInformation: [],
			unverifiedSupplementary: [],
			unavailableOfficial: [],
			confidence: "high",
		});
		assert.equal(r.validationStatus, "incomplete");
		assert.equal(r.canGenerateTimetable, true);
	});

	it("marks complete when sections covered and sources present", () => {
		const r = assessSyllabusQuality(RBI_GRADE_B_DEFINITION, baseSyllabus, {
			majorSections: RBI_GRADE_B_DEFINITION.stages[0]!.officialSectionLabels.map((label, i) => ({
				sectionId: `s${i}`,
				label,
				covered: true,
				sourceIds: ["s1"],
			})),
			missingTopics: [],
			conflictingInformation: [],
			unverifiedSupplementary: [],
			unavailableOfficial: [],
			confidence: "high",
		});
		assert.equal(r.validationStatus, "complete");
	});
});