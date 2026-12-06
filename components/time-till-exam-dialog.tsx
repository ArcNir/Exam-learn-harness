"use client";

import { useCallback, useState } from "react";
import {
	EXAM_PRIORITY_OPTIONS,
	validateExamDraft,
	type ExamDraft,
	type ExamEvent,
	type ExamPriority,
} from "@/src/core";
import { ConnectionDialog, ConnectionFooter } from "@/components/settings/connection-controls";
import { SettingsSegmentedControl } from "@/components/settings/controls";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { CloseOutcome } from "@/components/interaction-layers";

export function ExamDialogBody({
	mode,
	name,
	examDate,
	priority,
	canSave,
	busy,
	onNameChange,
	onExamDateChange,
	onPriorityChange,
	onCancel,
	onSave,
	onDelete,
	saveError,
}: {
	mode: "add" | "edit";
	name: string;
	examDate: string;
	priority: ExamPriority;
	canSave: boolean;
	busy: boolean;
	saveError?: string | null;
	onNameChange: (value: string) => void;
	onExamDateChange: (value: string) => void;
	onPriorityChange: (value: ExamPriority) => void;
	onCancel: () => void;
	onSave: () => void | Promise<void>;
	onDelete?: () => void | Promise<void>;
}) {
	const title = mode === "add" ? "Add exam" : "Edit exam";
	return (
		<div className="font-ui">
			<h2 className="font-title text-2xl tracking-tight text-foreground">{title}</h2>
			<div className="mt-4 flex flex-col gap-4">
				<label className="flex flex-col gap-1.5">
					<span className="text-xs uppercase tracking-widest text-muted-foreground">Exam name</span>
					<Input
						data-testid="exam-name"
						value={name}
						onChange={(e) => onNameChange(e.target.value)}
						placeholder="e.g. JEE Main"
						disabled={busy}
					/>
				</label>
				<label className="flex flex-col gap-1.5">
					<span className="text-xs uppercase tracking-widest text-muted-foreground">Exam date</span>
					<Input
						data-testid="exam-date"
						type="date"
						value={examDate}
						onChange={(e) => onExamDateChange(e.target.value)}
						disabled={busy}
					/>
				</label>
				<div className="flex flex-col gap-1.5">
					<span className="text-xs uppercase tracking-widest text-muted-foreground">Priority</span>
					<SettingsSegmentedControl
						label="Priority"
						testidPrefix="exam-priority"
						options={EXAM_PRIORITY_OPTIONS}
						value={priority}
						disabled={busy}
						onChange={onPriorityChange}
					/>
				</div>
			</div>
			{saveError && (
				<p role="alert" data-testid="exam-save-error" className="mt-3 text-xs text-destructive">
					{saveError}
				</p>
			)}
			<ConnectionFooter
				testid="exam-dialog-footer"
				leading={
					mode === "edit" && onDelete ? (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							data-testid="exam-delete"
							disabled={busy}
							className="cursor-pointer text-error hover:bg-error/10 hover:text-error"
							onClick={onDelete}
						>
							Delete
						</Button>
					) : undefined
				}
			>
				<Button type="button" variant="outline" size="sm" disabled={busy} onClick={onCancel}>
					Cancel
				</Button>
				<Button
					type="button"
					variant="default"
					size="sm"
					data-testid="exam-save"
					disabled={busy || !canSave}
					onClick={onSave}
				>
					Save
				</Button>
			</ConnectionFooter>
		</div>
	);
}

export function ExamDialog({
	mode,
	exam,
	onClose,
	onSave,
	onDelete,
}: {
	mode: "add" | "edit";
	exam?: ExamEvent;
	onClose: () => void;
	onSave: (draft: ExamDraft) => boolean | Promise<boolean>;
	onDelete?: () => boolean | Promise<boolean>;
}) {
	const [name, setName] = useState(exam?.name ?? "");
	const [examDate, setExamDate] = useState(exam?.examDate ?? "");
	const [priority, setPriority] = useState<ExamPriority>(exam?.priority ?? "serious");
	const [busy, setBusy] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);

	const draftValid = validateExamDraft({ name, examDate, priority });
	const canSave = draftValid.ok;

	const requestClose = useCallback((): CloseOutcome => {
		if (busy) return "blocked";
		onClose();
		return "closed";
	}, [busy, onClose]);

	const save = async () => {
		if (!draftValid.ok || busy) return;
		setBusy(true);
		setSaveError(null);
		try {
			const ok = await onSave(draftValid.value);
			if (!ok) {
				setSaveError("Couldn't save the exam. Try again.");
				return;
			}
			onClose();
		} catch {
			setSaveError("Couldn't save the exam. Try again.");
		} finally {
			setBusy(false);
		}
	};

	const del = async () => {
		if (busy || !onDelete) return;
		setBusy(true);
		try {
			const ok = await onDelete();
			if (ok) onClose();
		} catch {
			setSaveError("Couldn't delete the exam. Try again.");
		} finally {
			setBusy(false);
		}
	};

	return (
		<ConnectionDialog
			busy={busy}
			label={mode === "add" ? "Add exam" : "Edit exam"}
			testid="exam-dialog"
			backdropTestid="exam-dialog-backdrop"
			onClose={requestClose}
		>
			<ExamDialogBody
				mode={mode}
				name={name}
				examDate={examDate}
				priority={priority}
				canSave={canSave}
				busy={busy}
				onNameChange={setName}
				onExamDateChange={setExamDate}
				onPriorityChange={setPriority}
				onCancel={onClose}
				onSave={() => {
					void save();
				}}
				onDelete={
					mode === "edit"
						? () => {
								void del();
							}
						: undefined
				}
				saveError={saveError}
			/>
		</ConnectionDialog>
	);
}