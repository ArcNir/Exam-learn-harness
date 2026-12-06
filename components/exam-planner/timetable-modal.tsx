"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ExamPlanRecord, ProgressMetrics } from "@/src/core";
import { daysBetween, formatExamDateLabel } from "@/src/core";
import { ConnectionDialog, ConnectionFooter } from "@/components/settings/connection-controls";
import { Button } from "@/components/ui/button";
import type { CloseOutcome } from "@/components/interaction-layers";
import { cn } from "@/lib/utils";

export function TimetableModal({
	planId,
	examName,
	examDate,
	onClose,
}: {
	planId: string;
	examName: string;
	examDate: string;
	onClose: () => void;
}) {
	const [plan, setPlan] = useState<ExamPlanRecord | null>(null);
	const [progress, setProgress] = useState<ProgressMetrics | null>(null);
	const [busy, setBusy] = useState(false);
	const [subjectFilter, setSubjectFilter] = useState<string>("all");
	const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "completed">("all");
	const [openWeeks, setOpenWeeks] = useState<Record<string, boolean>>({});

	const load = useCallback(async () => {
		const res = await fetch(`/api/exam-planner/plans/${encodeURIComponent(planId)}`, { cache: "no-store" });
		if (!res.ok) return;
		const body = (await res.json()) as { plan: ExamPlanRecord; progress: ProgressMetrics };
		setPlan(body.plan);
		setProgress(body.progress);
		const weekOpen: Record<string, boolean> = {};
		for (const w of body.plan.weeklyTargets) weekOpen[w.id] = true;
		setOpenWeeks(weekOpen);
	}, [planId]);

	useEffect(() => {
		void load();
	}, [load]);

	const requestClose = (): CloseOutcome => {
		onClose();
		return "closed";
	};

	const toggleTask = async (taskId: string, completed: boolean) => {
		if (!plan) return;
		setBusy(true);
		const res = await fetch(
			`/api/exam-planner/plans/${encodeURIComponent(planId)}/tasks/${encodeURIComponent(taskId)}`,
			{
				method: "PATCH",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ completed, expectedRevision: plan.revision }),
			},
		);
		setBusy(false);
		if (res.ok) void load();
	};

	const subjects = useMemo(() => {
		if (!plan) return [];
		return [...new Set(plan.tasks.map((t) => t.subject))].sort();
	}, [plan]);

	const filteredTasks = useMemo(() => {
		if (!plan) return [];
		return plan.tasks.filter((t) => {
			if (t.status === "obsolete") return false;
			if (subjectFilter !== "all" && t.subject !== subjectFilter) return false;
			if (statusFilter === "pending" && t.status !== "pending") return false;
			if (statusFilter === "completed" && t.status !== "completed") return false;
			return true;
		});
	}, [plan, subjectFilter, statusFilter]);

	const daysLeft = plan ? daysBetween(new Date(), examDate) : null;
	const examLabel = formatExamDateLabel(examDate);

	return (
		<ConnectionDialog
			busy={busy}
			label="Exam timetable"
			testid="timetable-dialog"
			backdropTestid="timetable-backdrop"
			onClose={requestClose}
		>
			<div className="font-ui flex max-h-[min(70vh,640px)] w-full max-w-3xl flex-col gap-4">
				<header data-testid="timetable-header">
					<h2 className="font-title text-2xl tracking-tight text-foreground">{examName}</h2>
					<p className="text-sm text-muted-foreground">
						{examLabel}
						{daysLeft !== null && daysLeft >= 0 ? ` · ${daysLeft} days remaining` : null}
					</p>
					{progress && (
						<div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4" data-testid="timetable-progress">
							<span>Completion: {progress.completionPercent}%</span>
							<span>Tasks: {progress.completedTasks}/{progress.totalTasks}</span>
							<span>
								Hours: {Math.round(progress.completedMinutes / 60)}/
								{Math.round(progress.plannedMinutes / 60)}
							</span>
							<span>Pending: {progress.pendingTasks}</span>
						</div>
					)}
				</header>
				<div className="flex flex-wrap gap-2 text-xs">
					<select
						className="rounded border border-border bg-card px-2 py-1"
						data-testid="timetable-subject-filter"
						value={subjectFilter}
						onChange={(e) => setSubjectFilter(e.target.value)}
					>
						<option value="all">All subjects</option>
						{subjects.map((s) => (
							<option key={s} value={s}>
								{s}
							</option>
						))}
					</select>
					<select
						className="rounded border border-border bg-card px-2 py-1"
						data-testid="timetable-status-filter"
						value={statusFilter}
						onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
					>
						<option value="all">All tasks</option>
						<option value="pending">Pending</option>
						<option value="completed">Completed</option>
					</select>
				</div>
				<div className="min-h-0 flex-1 overflow-y-auto pr-1">
					{!plan && <p className="text-sm text-muted-foreground">Loading timetable…</p>}
					{plan?.weeklyTargets.map((week) => {
						const weekTasks = filteredTasks.filter((t) => week.taskIds.includes(t.id));
						if (weekTasks.length === 0) return null;
						const done = weekTasks.filter((t) => t.status === "completed").length;
						const pct = weekTasks.length ? Math.round((done / weekTasks.length) * 100) : 0;
						const open = openWeeks[week.id] ?? false;
						return (
							<section key={week.id} className="mb-3 rounded-lg border border-border">
								<button
									type="button"
									className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-medium"
									data-testid={`timetable-week-${week.id}`}
									onClick={() => setOpenWeeks((o) => ({ ...o, [week.id]: !open }))}
								>
									<span>
										{week.weekStart} – {week.weekEnd} · {pct}% complete
									</span>
									<span className="text-xs text-muted-foreground">{week.targetHours}h planned</span>
								</button>
								{open && (
									<ul className="border-t border-border px-3 py-2">
										{weekTasks.map((task) => (
											<li key={task.id} className="flex gap-2 border-b border-border/50 py-2 last:border-0">
												<input
													type="checkbox"
													data-testid={`timetable-task-${task.id}`}
													checked={task.status === "completed"}
													disabled={busy}
													onChange={(e) => void toggleTask(task.id, e.target.checked)}
												/>
												<div className="min-w-0 flex-1">
													<p className={cn("text-sm", task.status === "completed" && "text-muted-foreground line-through")}>
														{task.title}
													</p>
													<p className="text-xs text-muted-foreground">{task.description}</p>
													<p className="text-xs text-muted-foreground">
														{task.scheduledDate} · {task.estimatedMinutes}m · {task.taskType}
													</p>
												</div>
											</li>
										))}
									</ul>
								)}
							</section>
						);
					})}
				</div>
			</div>
			<ConnectionFooter testid="timetable-footer">
				<Button type="button" variant="outline" size="sm" onClick={onClose}>
					Close
				</Button>
			</ConnectionFooter>
		</ConnectionDialog>
	);
}