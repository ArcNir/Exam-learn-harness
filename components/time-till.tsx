"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SurfaceRegion, usePageSurfaceBoundary } from "./plugin-surfaces";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { PlusIcon } from "lucide-react";
import { useTimeTillExams } from "@/components/time-till-storage";
import { ExamCountdownList } from "@/components/time-till-exam-list";
import { ExamDialog } from "@/components/time-till-exam-dialog";
import type { ExamEvent, UserPreferences } from "@/src/core";
import { PlannerConfigModal } from "@/components/exam-planner/planner-config-modal";
import { PlannerGenerationModal } from "@/components/exam-planner/planner-generation-modal";
import { TimetableModal } from "@/components/exam-planner/timetable-modal";
import { pollRunUntilSettled, useExamPlanSummaries } from "@/components/exam-planner/use-exam-plans";

type DialogState = null | { mode: "add" } | { mode: "edit"; exam: ExamEvent };

type PlannerFlow =
	| null
	| { step: "config"; exam: ExamEvent }
	| { step: "generating"; exam: ExamEvent; planId: string; phase: string; error?: string }
	| { step: "timetable"; exam: ExamEvent; planId: string };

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
	const examIds = useMemo(
		() => (exams && exams.length > 0 ? exams.map((e) => e.id) : null),
		[exams],
	);
	const { summaries, reload: reloadSummaries } = useExamPlanSummaries(examIds);
	const [dialog, setDialog] = useState<DialogState>(null);
	const [planner, setPlanner] = useState<PlannerFlow>(null);
	const [planBusy, setPlanBusy] = useState(false);
	const [now, setNow] = useState(() => new Date());

	useEffect(() => {
		const tick = () => setNow(new Date());
		const id = window.setInterval(tick, TICK_MS);
		return () => window.clearInterval(id);
	}, []);

	const runPipeline = async (exam: ExamEvent, planId: string, prefs: UserPreferences) => {
		setPlanBusy(true);
		try {
			setPlanner({ step: "generating", exam, planId, phase: "collecting" });
			await fetch(`/api/exam-planner/plans/${encodeURIComponent(planId)}/preferences`, {
				method: "PATCH",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ preferences: prefs, expectedRevision: 0 }),
			});
			const researchRes = await fetch(`/api/exam-planner/plans/${encodeURIComponent(planId)}/research`, {
				method: "POST",
			});
			if (!researchRes.ok) {
				const err = (await researchRes.json().catch(() => ({}))) as { error?: string };
				setPlanner({ step: "generating", exam, planId, phase: "done", error: err.error ?? "Research failed." });
				return;
			}
			const researchBody = (await researchRes.json()) as { runId: string };
			const researchOutcome = await pollRunUntilSettled(researchBody.runId, (phase) => {
				setPlanner({ step: "generating", exam, planId, phase });
			});
			if (researchOutcome === "failed") {
				setPlanner({ step: "generating", exam, planId, phase: "done", error: "Syllabus research failed." });
				return;
			}
			const ttRes = await fetch(`/api/exam-planner/plans/${encodeURIComponent(planId)}/timetable/generate`, {
				method: "POST",
			});
			if (!ttRes.ok) {
				setPlanner({ step: "generating", exam, planId, phase: "done", error: "Timetable generation failed." });
				return;
			}
			const ttBody = (await ttRes.json()) as { runId: string };
			const ttOutcome = await pollRunUntilSettled(ttBody.runId, (phase) => {
				setPlanner({ step: "generating", exam, planId, phase });
			});
			if (ttOutcome === "failed") {
				setPlanner({ step: "generating", exam, planId, phase: "done", error: "Timetable generation failed." });
				return;
			}
			await reloadSummaries();
			setPlanner({ step: "timetable", exam, planId });
		} finally {
			setPlanBusy(false);
		}
	};

	const openTimetable = (exam: ExamEvent) => {
		const summary = summaries[exam.id];
		if (!summary?.planId) return;
		setPlanner({ step: "timetable", exam, planId: summary.planId });
	};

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
							<ExamCountdownList
								exams={exams}
								now={now}
								onEdit={(exam) => setDialog({ mode: "edit", exam })}
								planSummaries={summaries}
								planBusy={planBusy}
								onPlan={(exam) => setPlanner({ step: "config", exam })}
								onTimetable={openTimetable}
							/>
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
					onDelete={() => removeExam(dialog.exam.id)}
				/>
			)}
			{planner?.step === "config" && (
				<PlannerConfigModal
					examName={planner.exam.name}
					busy={planBusy}
					onClose={() => setPlanner(null)}
					onSubmit={async (prefs) => {
						setPlanBusy(true);
						const res = await fetch("/api/exam-planner/plans", {
							method: "POST",
							headers: { "content-type": "application/json" },
							body: JSON.stringify({ eventId: planner.exam.id, preferences: prefs }),
						});
						if (res.status === 409) {
							const summaryRes = await fetch(
								`/api/exam-planner/plans/by-event/${encodeURIComponent(planner.exam.id)}`,
							);
							const body = (await summaryRes.json()) as { summary?: { planId: string } };
							if (body.summary?.planId) {
								await runPipeline(planner.exam, body.summary.planId, prefs);
								return;
							}
						}
						if (!res.ok) {
							setPlanBusy(false);
							return;
						}
						const created = (await res.json()) as { plan: { id: string } };
						await runPipeline(planner.exam, created.plan.id, prefs);
					}}
				/>
			)}
			{planner?.step === "generating" && (
				<PlannerGenerationModal
					phase={planner.phase}
					error={planner.error}
					busy={planBusy}
					onClose={() => {
						if (!planBusy) setPlanner(null);
					}}
				/>
			)}
			{planner?.step === "timetable" && (
				<TimetableModal
					planId={planner.planId}
					examName={planner.exam.name}
					examDate={planner.exam.examDate}
					onClose={() => {
						setPlanner(null);
						void reloadSummaries();
					}}
				/>
			)}
		</div>
	);
}