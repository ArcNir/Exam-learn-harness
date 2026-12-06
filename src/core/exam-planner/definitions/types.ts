export interface ExamStageDefinition {
	readonly id: string;
	readonly label: string;
	readonly officialSectionLabels: readonly string[];
}

export interface ExamDefinition {
	readonly key: string;
	readonly displayName: string;
	/** Case-insensitive patterns matched against event names. */
	readonly namePatterns: readonly RegExp[];
	readonly stages: readonly ExamStageDefinition[];
	readonly officialSourceUrlTemplates: readonly string[];
	readonly searchQueryTemplates: readonly string[];
}