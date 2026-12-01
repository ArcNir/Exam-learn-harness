import React from "react";
(globalThis as Record<string, unknown>).React = React;

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderWithInteractionLayers as renderToStaticMarkup } from "./interaction-layer-render.tsx";
import { TimeTillScreen } from "../components/time-till.tsx";
import { ExamCountdownList } from "../components/time-till-exam-list.tsx";
import type { ExamEvent } from "../src/core/time-till.ts";

describe("Time Till screen", () => {
	it("uses the shared top bar shell and shows add exam with empty list", () => {
		const html = renderToStaticMarkup(<TimeTillScreen />);
		assert.ok(html.includes("lh-wco-gutter"));
		assert.ok(html.includes("lh-drag"));
		assert.ok(html.includes('aria-label="Open sidebar"'));
		assert.ok(html.includes("font-title text-3xl tracking-tight"));
		assert.ok(html.includes("Time Till"));
		assert.ok(html.includes('data-testid="time-till-screen"'));
		assert.ok(html.includes('data-testid="exam-add"'));
		assert.ok(html.includes("Loading"));
	});

	it("renders exam cards with countdown labels", () => {
		const exams: ExamEvent[] = [
			{ id: "a", name: "Boards", examDate: "2099-06-01", priority: "very-serious" },
		];
		const html = renderToStaticMarkup(
			<ExamCountdownList exams={exams} now={new Date(2099, 0, 1)} onEdit={() => {}} />,
		);
		assert.ok(html.includes('data-testid="exam-list"'));
		assert.ok(html.includes('data-testid="exam-card-a"'));
		assert.ok(html.includes("Boards"));
		assert.match(html, /\d+d \d+h \d+m/);
	});
});