import * as crypto from "node:crypto";
import {
	CURRENT_EXAM_RECORD_VERSION,
	type ExamRecord,
} from "../core/contracts/exam-planner.ts";
import { examRecordFromDraft } from "../core/exam-planner/identify.ts";
import {
	newExamId,
	validateExamDraft,
	type ExamDraft,
	type ExamEvent,
} from "../core/time-till.ts";
import { stores } from "./stores.ts";

export function listExamEvents(): ExamEvent[] {
	return stores.examStore.listExams().map(toExamEvent);
}

export function getExamEvent(id: string): ExamEvent | null {
	const r = stores.examStore.getExam(id);
	return r ? toExamEvent(r) : null;
}

function toExamEvent(r: ExamRecord): ExamEvent {
	return { id: r.id, name: r.name, examDate: r.examDate, priority: r.priority };
}

export function createExam(draft: ExamDraft): ExamEvent | { error: string } {
	const validated = validateExamDraft(draft);
	if (!validated.ok) return { error: validated.error };
	const now = new Date().toISOString();
	const id = newExamId({ randomUUID: () => crypto.randomUUID() });
	const record = examRecordFromDraft(validated.value, id, now);
	stores.examStore.saveExam({ ...record, version: CURRENT_EXAM_RECORD_VERSION });
	return toExamEvent(record);
}

export function updateExam(id: string, draft: ExamDraft): ExamEvent | { error: string } {
	const existing = stores.examStore.getExam(id);
	if (!existing) return { error: "Exam not found." };
	const validated = validateExamDraft(draft);
	if (!validated.ok) return { error: validated.error };
	const record: ExamRecord = {
		...existing,
		...validated.value,
		updatedAt: new Date().toISOString(),
		version: CURRENT_EXAM_RECORD_VERSION,
	};
	stores.examStore.saveExam(record);
	return toExamEvent(record);
}

export function deleteExamEvent(id: string): boolean {
	return stores.examStore.deleteExam(id);
}

export function migrateLocalExams(exams: unknown): { imported: number; exams: ExamEvent[] } {
	const parsed = Array.isArray(exams) ? exams : [];
	const seen = new Set(stores.examStore.listExams().map((e) => e.id));
	let imported = 0;
	for (const raw of parsed) {
		if (!raw || typeof raw !== "object") continue;
		const r = raw as Record<string, unknown>;
		const draft = validateExamDraft({
			name: typeof r.name === "string" ? r.name : "",
			examDate: typeof r.examDate === "string" ? r.examDate : "",
			priority:
				r.priority === "very-serious" || r.priority === "serious" || r.priority === "practice"
					? r.priority
					: "practice",
		});
		if (!draft.ok) continue;
		const id = typeof r.id === "string" && r.id && !seen.has(r.id)
			? r.id
			: newExamId({ randomUUID: () => crypto.randomUUID() });
		if (stores.examStore.getExam(id)) continue;
		const now = new Date().toISOString();
		const record = examRecordFromDraft(draft.value, id, now);
		stores.examStore.saveExam(record);
		seen.add(id);
		imported += 1;
	}
	return { imported, exams: listExamEvents() };
}