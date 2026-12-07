import React from "react";
(globalThis as Record<string, unknown>).React = React;

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseHTML } from "linkedom";
import { renderWithInteractionLayers as renderToStaticMarkup } from "./interaction-layer-render.tsx";
import { ExamCountdownList } from "../components/time-till-exam-list.tsx";
import type { ExamEvent } from "../src/core/time-till.ts";

const sample: ExamEvent[] = [
	{ id: "a", name: "RBI Grade B 2027", examDate: "2099-06-01", priority: "very-serious" },
];

describe("Exam planner card actions", () => {
	it("shows Plan when no timetable exists", () => {
		const { document } = parseHTML(
			renderToStaticMarkup(
				<ExamCountdownList
					exams={sample}
					now={new Date(2099, 0, 1)}
					onEdit={() => {}}
					onPlan={() => {}}
					onTimetable={() => {}}
					planSummaries={{ a: null }}
				/>,
			),
		);
		assert.ok(document.querySelector('[data-testid="exam-plan-a"]'));
		assert.equal(document.querySelector('[data-testid="exam-timetable-a"]'), null);
	});

	it("shows Timetable when a plan exists", () => {
		const { document } = parseHTML(
			renderToStaticMarkup(
				<ExamCountdownList
					exams={sample}
					now={new Date(2099, 0, 1)}
					onEdit={() => {}}
					onPlan={() => {}}
					onTimetable={() => {}}
					planSummaries={{ a: { hasTimetable: true } }}
				/>,
			),
		);
		assert.ok(document.querySelector('[data-testid="exam-timetable-a"]'));
		assert.equal(document.querySelector('[data-testid="exam-plan-a"]'), null);
	});

	it("exposes planner controls for touch via focus-within and coarse pointer", () => {
		const html = renderToStaticMarkup(
			<ExamCountdownList
				exams={sample}
				now={new Date(2099, 0, 1)}
				onEdit={() => {}}
				onPlan={() => {}}
				onTimetable={() => {}}
			/>,
		);
		assert.ok(html.includes("focus-within:opacity-100"));
		assert.ok(html.includes("pointer:coarse"));
	});
});