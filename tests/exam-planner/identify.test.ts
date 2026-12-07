import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSearchQueries, daysBetween, identifyExamination } from "../../src/core/exam-planner/identify.ts";
import { matchExamDefinition } from "../../src/core/exam-planner/definitions/index.ts";

describe("exam-planner identify", () => {
	it("matches RBI Grade B from event name", () => {
		assert.ok(matchExamDefinition("RBI Grade B 2027"));
	});

	it("identifies examination with valid date", () => {
		const now = new Date(2026, 5, 1);
		const r = identifyExamination({ name: "RBI Grade B 2027", examDate: "2027-09-01" }, now);
		assert.equal(r.ok, true);
		if (r.ok) {
			assert.equal(r.value.examinationKey, "rbi-grade-b");
			assert.equal(r.value.daysRemaining !== null && r.value.daysRemaining > 0, true);
		}
	});

	it("rejects unknown examination names", () => {
		const r = identifyExamination({ name: "Random Quiz", examDate: "2027-01-01" }, new Date());
		assert.equal(r.ok, false);
	});

	it("builds search queries with year", () => {
		const def = matchExamDefinition("RBI Grade B 2027")!;
		const q = buildSearchQueries(def, 2027);
		assert.ok(q.some((line) => line.includes("2027")));
	});

	it("calculates days between", () => {
		const now = new Date(2026, 0, 1);
		assert.equal(daysBetween(now, "2026-01-03"), 2);
	});
});