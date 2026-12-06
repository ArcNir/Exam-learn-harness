import React from "react";
(globalThis as Record<string, unknown>).React = React;

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseHTML } from "linkedom";
import { renderWithInteractionLayers as renderToStaticMarkup } from "./interaction-layer-render.tsx";
import { ExamCountdownList } from "../components/time-till-exam-list.tsx";
import type { ExamEvent } from "../src/core/time-till.ts";

const sample: ExamEvent[] = [
	{ id: "a", name: "Boards", examDate: "2099-06-01", priority: "very-serious" },
	{ id: "b", name: "NEET", examDate: "2099-07-15", priority: "serious" },
];

describe("ExamCountdownList", () => {
	it("shows empty state when there are no exams", () => {
		const html = renderToStaticMarkup(
			<ExamCountdownList exams={[]} now={new Date()} onEdit={() => {}} onPlan={() => {}} onTimetable={() => {}} />,
		);
		assert.ok(html.includes('data-testid="exam-list-empty"'));
		assert.ok(html.includes("No exams yet. Add one to start a countdown."));
	});

	it("uses a responsive grid for exam cards", () => {
		const { document } = parseHTML(
			renderToStaticMarkup(
				<ExamCountdownList
					exams={sample}
					now={new Date(2099, 0, 1)}
					onEdit={() => {}}
					onPlan={() => {}}
					onTimetable={() => {}}
				/>,
			),
		);
		const list = document.querySelector('[data-testid="exam-list"]');
		assert.ok(list);
		assert.ok(list.className.includes("grid"));
		assert.ok(list.className.includes("grid-cols-1"));
		assert.ok(list.className.includes("sm:grid-cols-2"));
		assert.ok(list.className.includes("md:grid-cols-3"));
	});

	it("renders product-style cards with edit pencil, not a whole-card button", () => {
		const { document } = parseHTML(
			renderToStaticMarkup(
				<ExamCountdownList
					exams={sample}
					now={new Date(2099, 0, 1)}
					onEdit={() => {}}
					onPlan={() => {}}
					onTimetable={() => {}}
				/>,
			),
		);
		const card = document.querySelector('[data-testid="exam-card-a"]');
		assert.ok(card);
		assert.notEqual(card.tagName, "BUTTON");
		assert.ok(card.className.includes("group"));

		const edit = document.querySelector('[data-testid="exam-edit-a"]');
		assert.ok(edit);
		assert.equal(edit.tagName, "BUTTON");
		assert.equal(edit.getAttribute("aria-label"), "Edit exam");
		assert.ok(edit.className.includes("opacity-0"));
		assert.ok(edit.className.includes("group-hover:opacity-100"));
		assert.ok(edit.className.includes("focus-visible:opacity-100"));
	});

	it("shows countdown, name, and priority on each card", () => {
		const html = renderToStaticMarkup(
			<ExamCountdownList
				exams={sample}
				now={new Date(2099, 0, 1)}
				onEdit={() => {}}
				onPlan={() => {}}
				onTimetable={() => {}}
			/>,
		);
		assert.ok(html.includes('data-testid="exam-countdown-a"'));
		assert.ok(html.includes("Boards"));
		assert.ok(html.includes("Very Serious"));
		assert.match(html, /\d+d \d+h \d+m/);
	});
});