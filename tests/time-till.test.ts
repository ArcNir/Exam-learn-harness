import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	EXAM_PRIORITY_OPTIONS,
	countdownState,
	deleteExam,
	formatCountdownDisplay,
	formatExamDateLabel,
	newExamId,
	localMidnightInstant,
	parseTimeTillStorage,
	priorityLabel,
	priorityWeight,
	serializeTimeTillStorage,
	sortExams,
	upsertExam,
	validateExamDraft,
	type ExamEvent,
} from "../src/core/time-till.ts";

describe("localMidnightInstant", () => {
	it("parses a valid calendar date as local midnight", () => {
		const instant = localMidnightInstant("2026-03-15");
		assert.ok(instant);
		assert.equal(instant.getFullYear(), 2026);
		assert.equal(instant.getMonth(), 2);
		assert.equal(instant.getDate(), 15);
		assert.equal(instant.getHours(), 0);
		assert.equal(instant.getMinutes(), 0);
	});

	it("rejects invalid and non-existent calendar days", () => {
		assert.equal(localMidnightInstant("2026-02-30"), null);
		assert.equal(localMidnightInstant("not-a-date"), null);
		assert.equal(localMidnightInstant("2026/03/15"), null);
	});
});

describe("countdownState", () => {
	const exam = "2026-06-15";

	it("counts down to local midnight before the exam day", () => {
		const now = new Date(2026, 5, 14, 12, 0, 0, 0);
		const state = countdownState(now, exam);
		assert.equal(state.phase, "upcoming");
		assert.ok(state.remainingMs! > 0);
		assert.ok(state.remainingMs! <= 12 * 60 * 60 * 1000 + 1000);
	});

	it("shows today on the exam calendar day after midnight", () => {
		const now = new Date(2026, 5, 15, 9, 30, 0, 0);
		assert.equal(countdownState(now, exam).phase, "today");
	});

	it("shows past after the exam calendar day", () => {
		const now = new Date(2026, 5, 16, 0, 0, 0, 0);
		assert.equal(countdownState(now, exam).phase, "past");
	});

	it("reaches zero at the start of the exam day", () => {
		const now = new Date(2026, 5, 15, 0, 0, 0, 0);
		const state = countdownState(now, exam);
		assert.equal(state.phase, "today");
	});
});

describe("formatCountdownDisplay", () => {
	it("formats upcoming remaining time", () => {
		const exam = "2026-06-15";
		const now = new Date(2026, 5, 10, 0, 0, 0, 0);
		const state = countdownState(now, exam);
		const text = formatCountdownDisplay(state);
		assert.match(text, /^\d+d \d+h \d+m$/);
	});

	it("labels today and past", () => {
		const exam = "2026-06-15";
		assert.equal(formatCountdownDisplay(countdownState(new Date(2026, 5, 15, 8, 0), exam)), "Today");
		assert.equal(formatCountdownDisplay(countdownState(new Date(2026, 5, 20, 8, 0), exam)), "Past");
	});
});

describe("validateExamDraft", () => {
	it("accepts a trimmed valid draft", () => {
		const result = validateExamDraft({ name: "  JEE Main  ", examDate: "2026-04-01", priority: "serious" });
		assert.equal(result.ok, true);
		if (result.ok) {
			assert.equal(result.value.name, "JEE Main");
			assert.equal(result.value.examDate, "2026-04-01");
		}
	});

	it("rejects empty name and invalid date", () => {
		assert.equal(validateExamDraft({ name: "   ", examDate: "2026-04-01", priority: "practice" }).ok, false);
		assert.equal(validateExamDraft({ name: "X", examDate: "2026-13-40", priority: "practice" }).ok, false);
		assert.equal(validateExamDraft({ name: "X", examDate: "2026-04-01", priority: "nope" as never }).ok, false);
	});
});

describe("sortExams", () => {
	const sample: ExamEvent[] = [
		{ id: "b", name: "Beta", examDate: "2026-06-20", priority: "practice" },
		{ id: "a", name: "Alpha", examDate: "2026-06-20", priority: "very-serious" },
		{ id: "c", name: "Earlier", examDate: "2026-05-01", priority: "serious" },
	];

	it("orders by date, then priority, then name", () => {
		const sorted = sortExams(sample);
		assert.deepEqual(sorted.map((e) => e.id), ["c", "a", "b"]);
	});
});

describe("storage and CRUD", () => {
	const valid: ExamEvent[] = [
		{ id: "1", name: "A", examDate: "2026-01-01", priority: "serious" },
	];

	it("round-trips through serialize and parse", () => {
		const raw = serializeTimeTillStorage(valid);
		assert.deepEqual(parseTimeTillStorage(JSON.parse(raw)), valid);
	});

	it("tolerates corrupt storage", () => {
		assert.deepEqual(parseTimeTillStorage(null), []);
		assert.deepEqual(parseTimeTillStorage({}), []);
		assert.deepEqual(parseTimeTillStorage([{ id: 1 }]), []);
	});

	it("upserts and deletes", () => {
		const added = upsertExam([], { name: "New", examDate: "2026-07-01", priority: "practice" }, "x");
		assert.equal(added.length, 1);
		assert.equal(added[0]!.id, "x");
		const updated = upsertExam(added, { name: "Renamed", examDate: "2026-07-02", priority: "very-serious" }, "x");
		assert.equal(updated[0]!.name, "Renamed");
		assert.equal(deleteExam(updated, "x").length, 0);
	});
});

describe("labels and options", () => {
	it("exposes priority options and labels", () => {
		assert.equal(EXAM_PRIORITY_OPTIONS.length, 3);
		assert.equal(priorityLabel("very-serious"), "Very Serious");
		assert.equal(priorityWeight("very-serious") < priorityWeight("practice"), true);
	});

	it("formats exam dates for display", () => {
		assert.match(formatExamDateLabel("2026-03-15"), /2026/);
		assert.match(formatExamDateLabel("2026-03-15"), /15/);
	});
});

describe("newExamId", () => {
	it("uses randomUUID when available", () => {
		assert.equal(newExamId({ randomUUID: () => "11111111-1111-4111-8111-111111111111" }), "11111111-1111-4111-8111-111111111111");
	});

	it("keeps fallback ids unique within the same millisecond", () => {
		const now = () => 1_700_000_000_000;
		const a = newExamId({ now, randomUUID: () => undefined });
		const b = newExamId({ now, randomUUID: () => undefined });
		assert.notEqual(a, b);
		assert.match(a, /^exam_/);
		assert.match(b, /^exam_/);
	});
});

describe("validate + upsert integration", () => {
	it("produces a sorted list entry after validation", () => {
		const draft = validateExamDraft({ name: "NEET", examDate: "2026-09-01", priority: "very-serious" });
		assert.equal(draft.ok, true);
		if (!draft.ok) return;
		const list = sortExams(upsertExam([], draft.value, "neet-1"));
		assert.equal(list[0]!.name, "NEET");
		assert.equal(list[0]!.priority, "very-serious");
	});
});