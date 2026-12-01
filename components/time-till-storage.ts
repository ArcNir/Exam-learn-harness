"use client";

import { useCallback, useEffect, useState } from "react";
import {
	parseTimeTillStorage,
	serializeTimeTillStorage,
	sortExams,
	upsertExam,
	deleteExam,
	validateExamDraft,
	newExamId,
	type ExamDraft,
	type ExamEvent,
} from "@/src/core";

export const TIME_TILL_STORAGE_KEY = "lh.time-till.exams.v1";

function readStorage(): ExamEvent[] {
	try {
		const raw: unknown = JSON.parse(window.localStorage.getItem(TIME_TILL_STORAGE_KEY) ?? "[]");
		return sortExams(parseTimeTillStorage(raw));
	} catch {
		return [];
	}
}

function writeStorage(exams: readonly ExamEvent[]): boolean {
	try {
		window.localStorage.setItem(TIME_TILL_STORAGE_KEY, serializeTimeTillStorage(exams));
		return true;
	} catch {
		return false;
	}
}

export function useTimeTillExams() {
	const [exams, setExams] = useState<ExamEvent[] | null>(null);

	useEffect(() => {
		setExams(readStorage());
	}, []);

	const addExam = useCallback((draft: ExamDraft) => {
		const validated = validateExamDraft(draft);
		if (!validated.ok) return false;
		const id = newExamId();
		let saved = false;
		setExams((prev) => {
			const base = prev ?? [];
			const next = upsertExam(base, validated.value, id);
			saved = writeStorage(next);
			return saved ? next : base;
		});
		return saved;
	}, []);

	const updateExam = useCallback((id: string, draft: ExamDraft) => {
		const validated = validateExamDraft(draft);
		if (!validated.ok) return false;
		let saved = false;
		setExams((prev) => {
			const base = prev ?? [];
			const next = upsertExam(base, validated.value, id);
			saved = writeStorage(next);
			return saved ? next : base;
		});
		return saved;
	}, []);

	const removeExam = useCallback((id: string) => {
		setExams((prev) => {
			const base = prev ?? [];
			const next = deleteExam(base, id);
			writeStorage(next);
			return next;
		});
	}, []);

	return { exams, addExam, updateExam, removeExam };
}