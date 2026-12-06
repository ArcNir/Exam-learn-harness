import { RBI_GRADE_B_DEFINITION } from "./rbi-grade-b.ts";
import type { ExamDefinition } from "./types.ts";

export type { ExamDefinition, ExamStageDefinition } from "./types.ts";

const REGISTRY: readonly ExamDefinition[] = [RBI_GRADE_B_DEFINITION];

export function listExamDefinitions(): readonly ExamDefinition[] {
	return REGISTRY;
}

export function getExamDefinition(key: string): ExamDefinition | null {
	return REGISTRY.find((d) => d.key === key) ?? null;
}

export function matchExamDefinition(eventName: string): ExamDefinition | null {
	for (const def of REGISTRY) {
		if (def.namePatterns.some((re) => re.test(eventName))) return def;
	}
	return null;
}