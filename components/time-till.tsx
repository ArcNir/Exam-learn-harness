"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SurfaceRegion, usePageSurfaceBoundary } from "./plugin-surfaces";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { PlusIcon } from "lucide-react";
import { useTimeTillExams } from "@/components/time-till-storage";
import { ExamCountdownList } from "@/components/time-till-exam-list";
import { ExamDialog } from "@/components/time-till-exam-dialog";
import type { ExamEvent } from "@/src/core";

type DialogState = null | { mode: "add" } | { mode: "edit"; exam: ExamEvent };

const TICK_MS = 60_000;

function examCountMeta(exams: readonly ExamEvent[] | null): string {
	if (exams === null) return "Loading…";
	if (exams.length === 0) return "No exams yet";
	return `${exams.length} ${exams.length === 1 ? "exam" : "exams"}`;
}

export function TimeTillScreen() {
	const pathname = usePathname();
	const bodyRef = useRef<HTMLDivElement>(null);
	const surfaceTarget = usePageSurfaceBoundary({ active: pathname === "/time-till", viewKey: "/time-till", bodyRef });
	const { exams, addExam, updateExam, removeExam } = useTimeTillExams();
	const [dialog, setDialog] = useState<DialogState>(null);
	const [now, setNow] = useState(() => new Date());

	useEffect(() => {
		const tick = () => setNow(new Date());
		const id = window.setInterval(tick, TICK_MS);
		return () => window.clearInterval(id);
	}, []);

	return (
		<div className="flex h-dvh min-w-0 flex-col">
			<TopBar>
				<h1 className="sr-only">Time Till</h1>
				<span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{examCountMeta(exams)}</span>
				<Button
					type="button"
					variant="outline"
					size="sm"
					data-testid="exam-add"
					className="shrink-0 cursor-pointer"
					onClick={() => setDialog({ mode: "add" })}
				>
					<PlusIcon className="size-3.5" />
					Add exam
				</Button>
			</TopBar>
			<div ref={bodyRef} className="relative flex min-h-0 min-w-0 flex-1 flex-col">
				<div
					data-testid="time-till-screen"
					className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto"
				>
					<div className="mx-auto w-full max-w-5xl px-4 py-6">
						{exams === null ? (
							<p className="text-sm text-muted-foreground">Loading…</p>
						) : (
							<ExamCountdownList exams={exams} now={now} onEdit={(exam) => setDialog({ mode: "edit", exam })} />
						)}
					</div>
				</div>
				<SurfaceRegion target={surfaceTarget} />
			</div>
			{dialog?.mode === "add" && (
				<ExamDialog
					mode="add"
					onClose={() => setDialog(null)}
					onSave={(draft) => addExam(draft)}
				/>
			)}
			{dialog?.mode === "edit" && (
				<ExamDialog
					mode="edit"
					exam={dialog.exam}
					onClose={() => setDialog(null)}
					onSave={(draft) => updateExam(dialog.exam.id, draft)}
					onDelete={() => {
						removeExam(dialog.exam.id);
						setDialog(null);
					}}
				/>
			)}
		</div>
	);
}