import type { ExamDefinition } from "./types.ts";

export const RBI_GRADE_B_DEFINITION: ExamDefinition = {
	key: "rbi-grade-b",
	displayName: "RBI Grade B",
	namePatterns: [
		/\brbi\s+grade\s*b\b/i,
		/\breserve\s+bank\s+.*grade\s*b\b/i,
	],
	stages: [
		{
			id: "phase-1",
			label: "Phase I (Preliminary)",
			officialSectionLabels: [
				"General Awareness",
				"Economic and Social Issues",
				"Finance and Management",
				"Quantitative Aptitude",
				"Reasoning",
				"English Language",
			],
		},
		{
			id: "phase-2",
			label: "Phase II (Mains)",
			officialSectionLabels: [
				"Economic and Social Issues",
				"English Writing Skills",
				"Finance and Management",
			],
		},
	],
	officialSourceUrlTemplates: [
		"https://www.rbi.org.in/",
		"https://opportunities.rbi.org.in/",
	],
	searchQueryTemplates: [
		"RBI Grade B {year} official notification syllabus site:rbi.org.in",
		"RBI Grade B {year} phase 1 phase 2 syllabus",
		"RBI Grade B examination pattern marking scheme",
	],
};