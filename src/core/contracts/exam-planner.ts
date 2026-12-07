/** Exam preparation planner — contracts (distinct from teaching PlanTree). */

export const CURRENT_EXAM_PLAN_VERSION = 1;
export const CURRENT_EXAM_RECORD_VERSION = 1;

export type ExamDateConfidence = "official" | "estimated" | "missing";

export type PipelineStatus =
	| "idle"
	| "pending"
	| "running"
	| "complete"
	| "incomplete"
	| "failed";

export type ContentClass = "official" | "foundational" | "supplementary" | "current_affairs";

export type TopicVerificationStatus = "verified" | "partial" | "unverified" | "conflicting";

export type LearningType = "conceptual" | "memorization" | "application" | "writing" | "current_affairs";

export type StudyTaskType =
	| "learn"
	| "practice"
	| "revision"
	| "mock"
	| "current_affairs";

export type StudyTaskStatus = "pending" | "completed" | "obsolete";

export interface ExamRecord {
	readonly id: string;
	readonly name: string;
	readonly examDate: string;
	readonly priority: "very-serious" | "serious" | "practice";
	readonly createdAt: string;
	readonly updatedAt: string;
	readonly version: number;
}

export interface SourceReference {
	readonly sourceId: string;
	readonly title: string;
	readonly url: string;
	readonly sourceType: string;
	readonly publicationDate?: string;
	readonly retrievedAt: string;
	readonly topicIds: readonly string[];
}

export interface SyllabusTopic {
	readonly topicId: string;
	readonly parentTopicId?: string;
	readonly subject: string;
	readonly stage?: string;
	readonly chapter: string;
	readonly subtopic: string;
	readonly description: string;
	readonly importance: number;
	readonly estimatedMinutes: number;
	readonly contentClass: ContentClass;
	readonly verificationStatus: TopicVerificationStatus;
	readonly learningType: LearningType;
	readonly sourceIds: readonly string[];
	readonly dynamicallyRefreshed?: boolean;
}

export interface SyllabusSnapshot {
	readonly version: number;
	readonly topics: readonly SyllabusTopic[];
	readonly sources: readonly SourceReference[];
	readonly createdAt: string;
}

export interface ValidationSectionReport {
	readonly sectionId: string;
	readonly label: string;
	readonly covered: boolean;
	readonly sourceIds: readonly string[];
}

export interface ValidationReport {
	readonly majorSections: readonly ValidationSectionReport[];
	readonly missingTopics: readonly string[];
	readonly conflictingInformation: readonly string[];
	readonly unverifiedSupplementary: readonly string[];
	readonly unavailableOfficial: readonly string[];
	readonly confidence: "high" | "medium" | "low";
	readonly completenessStatus: PipelineStatus;
	readonly createdAt: string;
}

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type PreparationLevel = "beginner" | "intermediate" | "advanced";

export interface UserPreferences {
	readonly weekdayHours: readonly number[];
	readonly preferredStudyTime?: "morning" | "afternoon" | "evening";
	readonly restDays: readonly Weekday[];
	readonly preparationLevel: PreparationLevel;
	readonly completedTopicIds: readonly string[];
	readonly includeRevision: boolean;
	readonly includeMockTests: boolean;
	readonly bufferDays: number;
}

export interface StudyTask {
	readonly id: string;
	readonly taskKey: string;
	readonly syllabusTopicId: string;
	readonly scheduledDate: string;
	readonly subject: string;
	readonly title: string;
	readonly description: string;
	readonly estimatedMinutes: number;
	readonly taskType: StudyTaskType;
	readonly status: StudyTaskStatus;
	readonly completionTimestamp?: string;
}

export interface WeeklyTarget {
	readonly id: string;
	readonly weekStart: string;
	readonly weekEnd: string;
	readonly targetHours: number;
	readonly subjectLabels: readonly string[];
	readonly taskIds: readonly string[];
}

export interface ScheduleWarning {
	readonly code: "capacity_deficit" | "deadline_tight";
	readonly message: string;
	readonly deficitMinutes?: number;
	readonly deprioritizedTopicIds?: readonly string[];
}

export interface GenerationState {
	readonly runId?: string;
	readonly phase?: string;
	readonly startedAt?: string;
	readonly lockToken?: string;
}

export interface ExamPlanRecord {
	readonly id: string;
	readonly eventId: string;
	readonly examinationKey: string;
	readonly examinationName: string;
	readonly examinationDate: string;
	readonly dateConfidence: ExamDateConfidence;
	readonly researchStatus: PipelineStatus;
	readonly validationStatus: PipelineStatus;
	readonly planningStatus: PipelineStatus;
	readonly researchVersion: number;
	readonly timetableVersion: number;
	readonly revision: number;
	readonly userPreferences: UserPreferences;
	readonly syllabus?: SyllabusSnapshot;
	readonly validationReport?: ValidationReport;
	readonly tasks: readonly StudyTask[];
	readonly weeklyTargets: readonly WeeklyTarget[];
	readonly scheduleWarnings: readonly ScheduleWarning[];
	readonly generation: GenerationState;
	readonly createdAt: string;
	readonly updatedAt: string;
	readonly version: number;
}

export type ExamPlannerRunPhase =
	| "collecting"
	| "searching"
	| "extracting"
	| "validating"
	| "organizing"
	| "scheduling"
	| "saving"
	| "done";

export type ExamPlannerRunKind = "research" | "timetable_generate" | "timetable_regenerate" | "dynamic_refresh";

export interface ExamPlannerRunRecord {
	readonly id: string;
	readonly planId: string;
	readonly kind: ExamPlannerRunKind;
	readonly phase: ExamPlannerRunPhase;
	readonly status: "running" | "complete" | "failed";
	readonly steps: readonly { phase: ExamPlannerRunPhase; message: string; at: string }[];
	readonly error?: string;
	readonly lockToken: string;
	readonly createdAt: string;
	readonly updatedAt: string;
}

export interface ExamPlanSummary {
	readonly planId: string;
	readonly eventId: string;
	readonly hasTimetable: boolean;
	readonly researchStatus: PipelineStatus;
	readonly planningStatus: PipelineStatus;
	readonly completionPercent: number;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
	weekdayHours: [2, 2, 2, 2, 2, 4, 4],
	preferredStudyTime: "evening",
	restDays: [0],
	preparationLevel: "beginner",
	completedTopicIds: [],
	includeRevision: true,
	includeMockTests: true,
	bufferDays: 3,
};