import type { StudyTask } from "../contracts/exam-planner.ts";
import { generateSchedule, type ScheduleInput, type ScheduleOutput } from "./schedule/index.ts";

export interface ReconcileInput extends ScheduleInput {
	readonly priorTasks: readonly StudyTask[];
}

export interface ReconcileOutput extends ScheduleOutput {
	readonly preservedCompleted: number;
	readonly rescheduledPending: number;
	readonly obsoleteCount: number;
}

export function reconcileTimetable(input: ReconcileInput): ReconcileOutput {
	const fresh = generateSchedule(input);
	const completedByKey = new Map<string, StudyTask>();
	const completedByTopic = new Map<string, StudyTask>();
	for (const t of input.priorTasks) {
		if (t.status === "completed") {
			completedByKey.set(t.taskKey, t);
			completedByTopic.set(`${t.syllabusTopicId}:${t.taskType}`, t);
		}
	}
	const newTopicIds = new Set(fresh.tasks.map((t) => t.syllabusTopicId));
	const merged: StudyTask[] = [];
	let preservedCompleted = 0;
	let rescheduledPending = 0;
	for (const prior of input.priorTasks) {
		if (prior.status === "completed") {
			merged.push(prior);
			preservedCompleted += 1;
		}
	}
	const completedKeys = new Set(merged.map((t) => t.taskKey));
	for (const next of fresh.tasks) {
		const done = completedByKey.get(next.taskKey) ?? completedByTopic.get(`${next.syllabusTopicId}:${next.taskType}`);
		if (done) {
			if (!completedKeys.has(done.taskKey)) {
				merged.push(done);
				completedKeys.add(done.taskKey);
				preservedCompleted += 1;
			}
			continue;
		}
		merged.push(next);
		rescheduledPending += 1;
	}
	let obsoleteCount = 0;
	for (const prior of input.priorTasks) {
		if (prior.status === "pending" && !newTopicIds.has(prior.syllabusTopicId)) {
			merged.push({ ...prior, status: "obsolete" });
			obsoleteCount += 1;
		}
	}
	merged.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
	const weeklyTargets = fresh.weeklyTargets.map((w) => {
		const taskIds = w.taskIds.filter((id) => merged.some((t) => t.id === id));
		return { ...w, taskIds };
	});
	return {
		tasks: merged,
		weeklyTargets,
		warnings: fresh.warnings,
		preservedCompleted,
		rescheduledPending,
		obsoleteCount,
	};
}