import type {
	ContentClass,
	PipelineStatus,
	SyllabusSnapshot,
	SyllabusTopic,
	ValidationReport,
} from "../../contracts/exam-planner.ts";
import type { ExamDefinition } from "../definitions/types.ts";

export interface QualityGateResult {
	readonly validationStatus: PipelineStatus;
	readonly completenessStatus: PipelineStatus;
	readonly canGenerateTimetable: boolean;
	readonly issues: readonly string[];
}

function topicHasSource(topic: SyllabusTopic): boolean {
	return topic.contentClass !== "official" || topic.sourceIds.length > 0;
}

export function assessSyllabusQuality(
	definition: ExamDefinition,
	syllabus: SyllabusSnapshot,
	partialReport: Pick<
		ValidationReport,
		| "majorSections"
		| "missingTopics"
		| "conflictingInformation"
		| "unverifiedSupplementary"
		| "unavailableOfficial"
		| "confidence"
	>,
): QualityGateResult {
	const issues: string[] = [];
	const officialTopics = syllabus.topics.filter((t) => t.contentClass === "official");
	const unsourcedOfficial = officialTopics.filter((t) => !topicHasSource(t));
	if (unsourcedOfficial.length > 0) {
		issues.push(
			`${unsourcedOfficial.length} officially classified topic(s) lack source attribution.`,
		);
	}
	const uncovered = partialReport.majorSections.filter((s) => !s.covered);
	if (uncovered.length > 0) {
		issues.push(
			`Missing official sections: ${uncovered.map((s) => s.label).join(", ")}.`,
		);
	}
	if (partialReport.conflictingInformation.length > 0) {
		issues.push("Conflicting source information remains unresolved.");
	}
	const hasExplicitUnavailable =
		partialReport.unavailableOfficial.length > 0 &&
		partialReport.unavailableOfficial.every((u) => u.trim().length > 0);
	const sectionsOk =
		uncovered.length === 0 ||
		(hasExplicitUnavailable && partialReport.confidence !== "low");
	const sourcesOk = unsourcedOfficial.length === 0;
	let completenessStatus: PipelineStatus = "incomplete";
	let validationStatus: PipelineStatus = "incomplete";
	if (sectionsOk && sourcesOk && partialReport.confidence !== "low") {
		completenessStatus = "complete";
		validationStatus = "complete";
	} else if (sourcesOk && partialReport.confidence === "medium" && uncovered.length <= 1) {
		validationStatus = "incomplete";
		completenessStatus = "incomplete";
	}
	const canGenerateTimetable =
		syllabus.topics.length > 0 &&
		(validationStatus === "complete" || validationStatus === "incomplete");
	return { validationStatus, completenessStatus, canGenerateTimetable, issues };
}

export function classifyTopicFromClaim(opts: {
	claimedAsOfficial: boolean;
	hasSource: boolean;
}): ContentClass {
	if (opts.claimedAsOfficial && opts.hasSource) return "official";
	if (opts.claimedAsOfficial && !opts.hasSource) return "supplementary";
	if (!opts.claimedAsOfficial && opts.hasSource) return "foundational";
	return "supplementary";
}

export const MAX_VALIDATION_SEARCH_ROUNDS = 2;