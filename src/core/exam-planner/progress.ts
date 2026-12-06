import type { ExamPlanRecord, StudyTask, WeeklyTarget } from "../contracts/exam-planner.ts";

export interface ProgressMetrics {
	readonly completionPercent: number;
	readonly remainingPercent: number;
	readonly completedTasks: number;
	readonly pendingTasks: number;
	readonly totalTasks: number;
	readonly plannedMinutes: number;
	readonly completedMinutes: number;
}

export function activeTasks(tasks: readonly StudyTask[]): StudyTask[] {
	return tasks.filter((t) => t.status !== "obsolete");
}

export function computeProgressMetrics(tasks: readonly StudyTask[]): ProgressMetrics {
	const active = activeTasks(tasks);
	if (active.length === 0) {
		return {
			completionPercent: 0,
			remainingPercent: 100,
			completedTasks: 0,
			pendingTasks: 0,
			totalTasks: 0,
			plannedMinutes: 0,
			completedMinutes: 0,
		};
	}
	const completed = active.filter((t) => t.status === "completed");
	const pending = active.filter((t) => t.status === "pending");
	const plannedMinutes = active.reduce((s, t) => s + t.estimatedMinutes, 0);
	const completedMinutes = completed.reduce((s, t) => s + t.estimatedMinutes, 0);
	const completionPercent = Math.round((completed.length / active.length) * 1000) / 10;
	return {
		completionPercent,
		remainingPercent: Math.round((100 - completionPercent) * 10) / 10,
		completedTasks: completed.length,
		pendingTasks: pending.length,
		totalTasks: active.length,
		plannedMinutes,
		completedMinutes,
	};
}

export function subjectProgress(
	tasks: readonly StudyTask[],
): Record<string, { completed: number; total: number }> {
	const out: Record<string, { completed: number; total: number }> = {};
	for (const t of activeTasks(tasks)) {
		const bucket = out[t.subject] ?? { completed: 0, total: 0 };
		bucket.total += 1;
		if (t.status === "completed") bucket.completed += 1;
		out[t.subject] = bucket;
	}
	return out;
}

export function weeklyProgress(
	tasks: readonly StudyTask[],
	weeklyTargets: readonly WeeklyTarget[],
): Record<string, number> {
	const out: Record<string, number> = {};
	for (const week of weeklyTargets) {
		const weekTasks = tasks.filter((t) => week.taskIds.includes(t.id) && t.status !== "obsolete");
		if (weekTasks.length === 0) {
			out[week.id] = 0;
			continue;
		}
		const done = weekTasks.filter((t) => t.status === "completed").length;
		out[week.id] = Math.round((done / weekTasks.length) * 1000) / 10;
	}
	return out;
}

export function planHasTimetable(plan: Pick<ExamPlanRecord, "tasks" | "planningStatus">): boolean {
	return plan.tasks.length > 0 && plan.planningStatus === "complete";
}