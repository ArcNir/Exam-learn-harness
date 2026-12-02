import React from "react";
(globalThis as Record<string, unknown>).React = React;

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderWithInteractionLayers as renderToStaticMarkup } from "./interaction-layer-render.tsx";
import { TimeTillScreen } from "../components/time-till.tsx";

describe("Time Till screen", () => {
	it("uses the shared top bar shell and shows add exam with empty list", () => {
		const html = renderToStaticMarkup(<TimeTillScreen />);
		assert.ok(html.includes("lh-wco-gutter"));
		assert.ok(html.includes("lh-drag"));
		assert.ok(html.includes('aria-label="Open sidebar"'));
		assert.ok(!html.includes("font-title text-3xl tracking-tight"));
		assert.ok(html.includes("sr-only"));
		assert.ok(html.includes("Time Till"));
		assert.ok(html.includes("No exams yet") || html.includes("Loading"));
		assert.ok(html.includes('data-testid="time-till-screen"'));
		assert.ok(html.includes('data-testid="exam-add"'));
		assert.ok(html.includes("Loading"));
	});
});