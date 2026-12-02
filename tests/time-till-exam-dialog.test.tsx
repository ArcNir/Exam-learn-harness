import React from "react";
(globalThis as Record<string, unknown>).React = React;

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderWithInteractionLayers as renderToStaticMarkup } from "./interaction-layer-render.tsx";
import { ExamDialogBody } from "../components/time-till-exam-dialog.tsx";

const noop = () => {};

describe("ExamDialogBody", () => {
	it("renders add exam fields and save affordances", () => {
		const html = renderToStaticMarkup(
			<ExamDialogBody
				mode="add"
				name=""
				examDate=""
				priority="serious"
				canSave={false}
				busy={false}
				onNameChange={noop}
				onExamDateChange={noop}
				onPriorityChange={noop}
				onCancel={noop}
				onSave={noop}
			/>,
		);
		assert.ok(html.includes("Add exam"));
		assert.ok(html.includes('data-testid="exam-name"'));
		assert.ok(html.includes('data-testid="exam-date"'));
		assert.ok(html.includes('data-testid="exam-priority-serious"'));
		assert.ok(html.includes('data-testid="exam-save"'));
		assert.doesNotMatch(html, /data-testid="exam-delete"/);
	});

	it("shows save error when provided", () => {
		const html = renderToStaticMarkup(
			<ExamDialogBody
				mode="add"
				name="X"
				examDate="2026-04-01"
				priority="practice"
				canSave={true}
				busy={false}
				saveError="Couldn't save the exam. Try again."
				onNameChange={noop}
				onExamDateChange={noop}
				onPriorityChange={noop}
				onCancel={noop}
				onSave={noop}
			/>,
		);
		assert.ok(html.includes('data-testid="exam-save-error"'));
		assert.ok(html.includes("save the exam"));
	});

	it("renders edit title and delete when editing", () => {
		const html = renderToStaticMarkup(
			<ExamDialogBody
				mode="edit"
				name="JEE"
				examDate="2026-04-01"
				priority="very-serious"
				canSave={true}
				busy={false}
				onNameChange={noop}
				onExamDateChange={noop}
				onPriorityChange={noop}
				onCancel={noop}
				onSave={noop}
				onDelete={noop}
			/>,
		);
		assert.ok(html.includes("Edit exam"));
		assert.ok(html.includes('data-testid="exam-delete"'));
		assert.ok(html.includes('data-testid="exam-priority-very-serious"'));
	});
});