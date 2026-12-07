import type { SyllabusSnapshot, SyllabusTopic, ValidationReport } from "../../contracts/exam-planner.ts";
import type { ExamDefinition } from "../definitions/types.ts";
import type { EvidenceBundle } from "./evidence.ts";
import { assessSyllabusQuality } from "./quality-gate.ts";

/** Deterministic topic seeds from official section labels — not LLM-invented requirements. */
export function heuristicSyllabusFromDefinition(
	definition: ExamDefinition,
	evidence: EvidenceBundle,
	version: number,
): { syllabus: SyllabusSnapshot; validationReport: ValidationReport } {
	const now = new Date().toISOString();
	const topics: SyllabusTopic[] = [];
	let topicIndex = 0;
	for (const stage of definition.stages) {
		for (const label of stage.officialSectionLabels) {
			topicIndex += 1;
			const topicId = `topic_${stage.id}_${topicIndex}`;
			const sourceIds = evidence.sources.slice(0, 2).map((s) => s.sourceId);
			topics.push({
				topicId,
				parentTopicId: undefined,
				subject: stage.label,
				stage: stage.id,
				chapter: label,
				subtopic: "Core syllabus coverage",
				description: `Cover the official ${label} section for ${definition.displayName}. Use cited sources; verify against the latest notification.`,
				importance: 8,
				estimatedMinutes: 120,
				contentClass: sourceIds.length > 0 ? "official" : "supplementary",
				verificationStatus: sourceIds.length > 0 ? "partial" : "unverified",
				learningType: "conceptual",
				sourceIds,
			});
		}
	}
	const syllabus: SyllabusSnapshot = {
		version,
		topics,
		sources: evidence.sources.map((s) => ({ ...s, topicIds: topics.filter((t) => t.sourceIds.includes(s.sourceId)).map((t) => t.topicId) })),
		createdAt: now,
	};
	const majorSections = definition.stages.flatMap((stage) =>
		stage.officialSectionLabels.map((label, i) => ({
			sectionId: `${stage.id}_${i}`,
			label,
			covered: topics.some((t) => t.chapter === label && t.sourceIds.length > 0),
			sourceIds: topics.find((t) => t.chapter === label)?.sourceIds ?? [],
		})),
	);
	const gate = assessSyllabusQuality(definition, syllabus, {
		majorSections,
		missingTopics: majorSections.filter((s) => !s.covered).map((s) => s.label),
		conflictingInformation: [],
		unverifiedSupplementary: [],
		unavailableOfficial: evidence.sources.length === 0 ? ["No web evidence collected; official handbook not retrieved."] : [],
		confidence: evidence.sources.length > 0 ? "medium" : "low",
	});
	const validationReport: ValidationReport = {
		majorSections,
		missingTopics: majorSections.filter((s) => !s.covered).map((s) => s.label),
		conflictingInformation: [],
		unverifiedSupplementary: topics.filter((t) => t.verificationStatus === "unverified").map((t) => t.topicId),
		unavailableOfficial: evidence.sources.length === 0 ? ["Search unavailable or returned no usable hits."] : [],
		confidence: evidence.sources.length > 0 ? "medium" : "low",
		completenessStatus: gate.completenessStatus,
		createdAt: now,
	};
	return { syllabus, validationReport };
}