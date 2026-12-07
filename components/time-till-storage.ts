"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sortExams, type ExamDraft, type ExamEvent } from "@/src/core";
import { TIME_TILL_STORAGE_KEY } from "./time-till-storage-key";

export { TIME_TILL_STORAGE_KEY } from "./time-till-storage-key";

async function fetchExams(): Promise<ExamEvent[]> {
	const res = await fetch("/api/time-till/exams", { cache: "no-store" });
	if (!res.ok) return [];
	const body = (await res.json()) as { exams?: ExamEvent[] };
	return sortExams(Array.isArray(body.exams) ? body.exams : []);
}

async function migrateLocalOnce(): Promise<void> {
	if (typeof window === "undefined") return;
	const flag = "lh.time-till.migrated.v1";
	if (window.localStorage.getItem(flag)) return;
	let raw: unknown = [];
	try {
		raw = JSON.parse(window.localStorage.getItem(TIME_TILL_STORAGE_KEY) ?? "[]");
	} catch {
		raw = [];
	}
	if (!Array.isArray(raw) || raw.length === 0) {
		window.localStorage.setItem(flag, "1");
		return;
	}
	await fetch("/api/time-till/exams/migrate-local", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ exams: raw }),
	}).catch(() => {});
	window.localStorage.setItem(flag, "1");
}

export function useTimeTillExams() {
	const [exams, setExams] = useState<ExamEvent[] | null>(null);
	const migrated = useRef(false);

	const reload = useCallback(async () => {
		const next = await fetchExams();
		setExams(next);
	}, []);

	useEffect(() => {
		void (async () => {
			if (!migrated.current) {
				migrated.current = true;
				await migrateLocalOnce();
			}
			await reload();
		})();
	}, [reload]);

	const addExam = useCallback(async (draft: ExamDraft) => {
		const res = await fetch("/api/time-till/exams", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(draft),
		});
		if (!res.ok) return false;
		const body = (await res.json()) as { exam?: ExamEvent };
		if (!body.exam) return false;
		setExams((prev) => sortExams([...(prev ?? []), body.exam!]));
		return true;
	}, []);

	const updateExam = useCallback(async (id: string, draft: ExamDraft) => {
		const res = await fetch(`/api/time-till/exams/${encodeURIComponent(id)}`, {
			method: "PUT",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(draft),
		});
		if (!res.ok) return false;
		const body = (await res.json()) as { exam?: ExamEvent };
		if (!body.exam) return false;
		setExams((prev) => sortExams((prev ?? []).map((e) => (e.id === id ? body.exam! : e))));
		return true;
	}, []);

	const removeExam = useCallback(async (id: string): Promise<boolean> => {
		const res = await fetch(`/api/time-till/exams/${encodeURIComponent(id)}`, { method: "DELETE" });
		if (!res.ok) return false;
		setExams((prev) => (prev ?? []).filter((e) => e.id !== id));
		return true;
	}, []);

	return { exams, addExam, updateExam, removeExam, reload };
}