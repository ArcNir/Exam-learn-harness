import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MAX_VALIDATION_SEARCH_ROUNDS } from "../../src/core/exam-planner/research/quality-gate.ts";
import { buildEvidenceBundle } from "../../src/core/exam-planner/research/evidence.ts";
import { heuristicSyllabusFromDefinition } from "../../src/core/exam-planner/research/heuristic-syllabus.ts";
import { RBI_GRADE_B_DEFINITION } from "../../src/core/exam-planner/definitions/rbi-grade-b.ts";

describe("validation loop bounds", () => {
	it("caps extra search rounds", () => {
		assert.equal(MAX_VALIDATION_SEARCH_ROUNDS, 2);
	});

	it("heuristic syllabus without evidence stays incomplete", () => {
		const evidence = buildEvidenceBundle([], new Date().toISOString());
		const { validationReport } = heuristicSyllabusFromDefinition(RBI_GRADE_B_DEFINITION, evidence, 1);
		assert.equal(validationReport.completenessStatus, "incomplete");
		assert.ok(validationReport.unavailableOfficial.length > 0);
	});
});