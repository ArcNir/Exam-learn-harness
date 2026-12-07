import type { ExamDateConfidence } from "../contracts/exam-planner.ts";
import type { ExamDraft, ExamEvent } from "../time-till.ts";
import { localMidnightInstant } from "../time-till.ts";
import { matchExamDefinition, type ExamDefinition } from "./definitions/index.ts";

const YEAR_RE = /\b(20\d{2})\b/;

export interface IdentifiedExamination {
	readonly examinationKey: string;
	readonly examinationName: string;
	readonly examinationDate: string;
	readonly dateConfidence: ExamDateConfidence;
	readonly year: number | null;
	readonly definition: ExamDefinition;
	readonly daysRemaining: number | null;
}

function parseYearFromName(name: string): number | null {
	const m = YEAR_RE.exec(name);
	if (!m) return null;
	const y = Number(m[1]);
	return Number.isFinite(y) ? y : null;
}

export function daysBetween(now: Date, examDate: string): number | null {
	const target = localMidnightInstant(examDate);
	if (!target) return null;
	const nowDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const examDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
	return Math.round((examDay.getTime() - nowDay.getTime()) / 86_400_000);
}

export function identifyExamination(
	exam: Pick<ExamEvent, "name" | "examDate">,
	now: Date,
): { ok: true; value: IdentifiedExamination } | { ok: false; error: string } {
	const definition = matchExamDefinition(exam.name);
	if (!definition) {
		return { ok: false, error: "No supported examination definition matched this event name." };
	}
	if (!localMidnightInstant(exam.examDate)) {
		return { ok: false, error: "Exam date is missing or invalid." };
	}
	const year = parseYearFromName(exam.name);
	const daysRemaining = daysBetween(now, exam.examDate);
	const dateConfidence: ExamDateConfidence =
		daysRemaining !== null && daysRemaining >= 0 ? "official" : "estimated";
	return {
		ok: true,
		value: {
			examinationKey: definition.key,
			examinationName: exam.name.trim(),
			examinationDate: exam.examDate,
			dateConfidence,
			year,
			definition,
			daysRemaining,
		},
	};
}

export function buildSearchQueries(
	definition: ExamDefinition,
	year: number | null,
): string[] {
	const y = year ?? new Date().getFullYear() + 1;
	return definition.searchQueryTemplates.map((tpl) => tpl.replace(/\{year\}/g, String(y)));
}

export function examRecordFromDraft(
	draft: ExamDraft,
	id: string,
	nowIso: string,
): import("../contracts/exam-planner.ts").ExamRecord {
	return {
		id,
		name: draft.name,
		examDate: draft.examDate,
		priority: draft.priority,
		createdAt: nowIso,
		updatedAt: nowIso,
		version: 1,
	};
}