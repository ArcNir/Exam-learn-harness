export type ExamPriority = "very-serious" | "serious" | "practice";

export interface ExamEvent {
	readonly id: string;
	readonly name: string;
	/** Calendar date in YYYY-MM-DD (local, no time of day). */
	readonly examDate: string;
	readonly priority: ExamPriority;
}

export const EXAM_PRIORITY_OPTIONS: readonly { value: ExamPriority; label: string }[] = [
	{ value: "very-serious", label: "Very Serious" },
	{ value: "serious", label: "Serious" },
	{ value: "practice", label: "Practice" },
] as const;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function localMidnightInstant(examDate: string): Date | null {
	const match = DATE_RE.exec(examDate);
	if (!match) return null;
	const year = Number(match[1]);
	const month = Number(match[2]) - 1;
	const day = Number(match[3]);
	const instant = new Date(year, month, day, 0, 0, 0, 0);
	if (instant.getFullYear() !== year || instant.getMonth() !== month || instant.getDate() !== day) return null;
	return instant;
}

function sameCalendarDay(a: Date, examDate: string): boolean {
	const instant = localMidnightInstant(examDate);
	if (!instant) return false;
	return a.getFullYear() === instant.getFullYear() && a.getMonth() === instant.getMonth() && a.getDate() === instant.getDate();
}

function dayAfterExam(a: Date, examDate: string): boolean {
	const instant = localMidnightInstant(examDate);
	if (!instant) return false;
	const examDay = new Date(instant.getFullYear(), instant.getMonth(), instant.getDate());
	const nowDay = new Date(a.getFullYear(), a.getMonth(), a.getDate());
	return nowDay.getTime() > examDay.getTime();
}

export type CountdownState =
	| { phase: "upcoming"; remainingMs: number }
	| { phase: "today" }
	| { phase: "past" };

export function countdownState(now: Date, examDate: string): CountdownState {
	const target = localMidnightInstant(examDate);
	if (!target) return { phase: "past" };
	if (dayAfterExam(now, examDate)) return { phase: "past" };
	if (sameCalendarDay(now, examDate) || now.getTime() >= target.getTime()) {
		if (sameCalendarDay(now, examDate)) return { phase: "today" };
		return { phase: "past" };
	}
	return { phase: "upcoming", remainingMs: Math.max(0, target.getTime() - now.getTime()) };
}

export function formatCountdownDisplay(state: CountdownState): string {
	if (state.phase === "today") return "Today";
	if (state.phase === "past") return "Past";
	const totalMinutes = Math.floor(state.remainingMs / 60_000);
	const days = Math.floor(totalMinutes / (60 * 24));
	const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
	const minutes = totalMinutes % 60;
	return `${days}d ${hours}h ${minutes}m`;
}

export function priorityLabel(priority: ExamPriority): string {
	return EXAM_PRIORITY_OPTIONS.find((o) => o.value === priority)?.label ?? priority;
}

export function priorityWeight(priority: ExamPriority): number {
	switch (priority) {
		case "very-serious": return 0;
		case "serious": return 1;
		case "practice": return 2;
	}
}

export type ExamDraft = Pick<ExamEvent, "name" | "examDate" | "priority">;

export function validateExamDraft(draft: ExamDraft): { ok: true; value: ExamDraft } | { ok: false; error: string } {
	const name = draft.name.trim();
	if (!name) return { ok: false, error: "Enter an exam name." };
	if (name.length > 200) return { ok: false, error: "Name is too long." };
	if (!localMidnightInstant(draft.examDate)) return { ok: false, error: "Pick a valid exam date." };
	if (!EXAM_PRIORITY_OPTIONS.some((o) => o.value === draft.priority)) return { ok: false, error: "Pick a priority." };
	return { ok: true, value: { name, examDate: draft.examDate, priority: draft.priority } };
}

export function sortExams(exams: readonly ExamEvent[]): ExamEvent[] {
	return [...exams].sort((a, b) => {
		const byDate = a.examDate.localeCompare(b.examDate);
		if (byDate !== 0) return byDate;
		const byPriority = priorityWeight(a.priority) - priorityWeight(b.priority);
		if (byPriority !== 0) return byPriority;
		return a.name.localeCompare(b.name);
	});
}

function isExamPriority(value: unknown): value is ExamPriority {
	return value === "very-serious" || value === "serious" || value === "practice";
}

function parseExamRecord(raw: unknown): ExamEvent | null {
	if (!raw || typeof raw !== "object") return null;
	const record = raw as Record<string, unknown>;
	if (typeof record.id !== "string" || !record.id) return null;
	const draft = validateExamDraft({
		name: typeof record.name === "string" ? record.name : "",
		examDate: typeof record.examDate === "string" ? record.examDate : "",
		priority: isExamPriority(record.priority) ? record.priority : "practice",
	});
	if (!draft.ok) return null;
	return { id: record.id, ...draft.value };
}

export function parseTimeTillStorage(raw: unknown): ExamEvent[] {
	if (!Array.isArray(raw)) return [];
	return raw.map(parseExamRecord).filter((e): e is ExamEvent => e !== null);
}

export function serializeTimeTillStorage(exams: readonly ExamEvent[]): string {
	return JSON.stringify(exams);
}

export function upsertExam(
	exams: readonly ExamEvent[],
	draft: ExamDraft,
	id: string,
): ExamEvent[] {
	const next: ExamEvent = { id, ...draft };
	const rest = exams.filter((e) => e.id !== id);
	return sortExams([...rest, next]);
}

export function deleteExam(exams: readonly ExamEvent[], id: string): ExamEvent[] {
	return exams.filter((e) => e.id !== id);
}

export function formatExamDateLabel(examDate: string): string {
	const instant = localMidnightInstant(examDate);
	if (!instant) return examDate;
	return instant.toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" });
}

let examIdFallbackSeq = 0;

export type NewExamIdDeps = {
	now?: () => number;
	randomUUID?: () => string | undefined;
};

/** IDs for new exams — prefers randomUUID; fallback stays unique within a millisecond. */
export function newExamId(deps?: NewExamIdDeps): string {
	const fromDeps = deps?.randomUUID?.();
	if (fromDeps) return fromDeps;
	if (deps?.randomUUID === undefined
		&& typeof globalThis.crypto !== "undefined"
		&& typeof globalThis.crypto.randomUUID === "function") {
		return globalThis.crypto.randomUUID();
	}
	const t = (deps?.now ?? Date.now)().toString(36);
	examIdFallbackSeq += 1;
	return `exam_${t}_${examIdFallbackSeq.toString(36)}`;
}