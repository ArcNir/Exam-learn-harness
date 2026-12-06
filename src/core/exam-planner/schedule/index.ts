import type {
	ScheduleWarning,
	StudyTask,
	StudyTaskType,
	SyllabusSnapshot,
	SyllabusTopic,
	UserPreferences,
	WeeklyTarget,
} from "../../contracts/exam-planner.ts";
import { stableTaskKey } from "../task-key.ts";
import { localMidnightInstant } from "../../time-till.ts";

function parseYmd(s: string): Date | null {
	return localMidnightInstant(s);
}

function formatYmd(d: Date): string {
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, "0");
	const day = String(d.getDate()).padStart(2, "0");
	return `${y}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
	const x = new Date(d);
	x.setDate(x.getDate() + n);
	return x;
}

export interface ScheduleInput {
	readonly planId: string;
	readonly examinationDate: string;
	readonly now: Date;
	readonly preferences: UserPreferences;
	readonly syllabus: SyllabusSnapshot;
	readonly existingTaskIds?: readonly string[];
}

export interface ScheduleOutput {
	readonly tasks: StudyTask[];
	readonly weeklyTargets: WeeklyTarget[];
	readonly warnings: ScheduleWarning[];
}

function orderedTopics(topics: readonly SyllabusTopic[]): SyllabusTopic[] {
	return [...topics].sort((a, b) => {
		const imp = b.importance - a.importance;
		if (imp !== 0) return imp;
		return a.subject.localeCompare(b.subject);
	});
}

function minutesForDay(prefs: UserPreferences, weekday: number): number {
	const h = prefs.weekdayHours[weekday] ?? 0;
	return Math.max(0, Math.round(h * 60));
}

function isRestDay(prefs: UserPreferences, weekday: number): boolean {
	return prefs.restDays.includes(weekday as UserPreferences["restDays"][number]);
}

function taskTypeForTopic(topic: SyllabusTopic, phase: "coverage" | "revision" | "mock"): StudyTaskType {
	if (phase === "revision") return "revision";
	if (phase === "mock") return "mock";
	if (topic.contentClass === "current_affairs") return "current_affairs";
	if (topic.learningType === "application") return "practice";
	return "learn";
}

function buildTaskDescription(topic: SyllabusTopic): string {
	return `Study ${topic.chapter}: ${topic.subtopic} — ${topic.description}`;
}

let taskSeq = 0;

function newTaskId(): string {
	taskSeq += 1;
	return `task_${taskSeq.toString(36)}_${Date.now().toString(36)}`;
}

export function generateSchedule(input: ScheduleInput): ScheduleOutput {
	taskSeq = 0;
	const examInstant = parseYmd(input.examinationDate);
	const nowDay = new Date(input.now.getFullYear(), input.now.getMonth(), input.now.getDate());
	if (!examInstant) {
		return { tasks: [], weeklyTargets: [], warnings: [{ code: "deadline_tight", message: "Invalid examination date." }] };
	}
	const buffer = input.preferences.bufferDays;
	const scheduleEnd = addDays(examInstant, -buffer);
	if (scheduleEnd.getTime() < nowDay.getTime()) {
		return {
			tasks: [],
			weeklyTargets: [],
			warnings: [{ code: "deadline_tight", message: "No preparation days remain before the buffer." }],
		};
	}
	const topics = orderedTopics(input.syllabus.topics);
	let totalAvailable = 0;
	const dayCapacities: { date: Date; minutes: number }[] = [];
	for (let cursor = new Date(nowDay); cursor.getTime() <= scheduleEnd.getTime(); cursor = addDays(cursor, 1)) {
		const wd = cursor.getDay();
		if (isRestDay(input.preferences, wd)) continue;
		const cap = minutesForDay(input.preferences, wd);
		if (cap > 0) {
			totalAvailable += cap;
			dayCapacities.push({ date: new Date(cursor), minutes: cap });
		}
	}
	const totalNeeded = topics.reduce((s, t) => s + t.estimatedMinutes, 0);
	const revFactor = input.preferences.includeRevision ? 1.15 : 1;
	const mockMinutes = input.preferences.includeMockTests ? 180 : 0;
	const neededWithExtras = Math.round(totalNeeded * revFactor) + mockMinutes;
	const warnings: ScheduleWarning[] = [];
	let topicsToSchedule = topics;
	if (neededWithExtras > totalAvailable && topics.length > 0) {
		const deficit = neededWithExtras - totalAvailable;
		warnings.push({
			code: "capacity_deficit",
			message: `Available study time is short by about ${Math.round(deficit / 60)} hour(s). Lower-priority topics were deprioritized.`,
			deficitMinutes: deficit,
			deprioritizedTopicIds: topics.slice(Math.max(1, Math.floor(topics.length * 0.7))).map((t) => t.topicId),
		});
		const cutoff = Math.max(1, Math.floor((totalAvailable / neededWithExtras) * topics.length));
		topicsToSchedule = topics.slice(0, cutoff);
	}
	const tasks: StudyTask[] = [];
	let topicIndex = 0;
	let dayIndex = 0;
	const phase: "coverage" | "revision" | "mock" = "coverage";
	while (topicIndex < topicsToSchedule.length && dayIndex < dayCapacities.length) {
		const day = dayCapacities[dayIndex];
		if (!day) break;
		let used = 0;
		while (topicIndex < topicsToSchedule.length) {
			const topic = topicsToSchedule[topicIndex];
			if (!topic) break;
			if (used + topic.estimatedMinutes > day.minutes) break;
			const taskType = taskTypeForTopic(topic, phase);
			const taskKey = stableTaskKey(input.planId, topic.topicId, taskType, phase);
			tasks.push({
				id: newTaskId(),
				taskKey,
				syllabusTopicId: topic.topicId,
				scheduledDate: formatYmd(day.date),
				subject: topic.subject,
				title: `${topic.chapter}: ${topic.subtopic}`,
				description: buildTaskDescription(topic),
				estimatedMinutes: topic.estimatedMinutes,
				taskType,
				status: "pending",
			});
			used += topic.estimatedMinutes;
			topicIndex += 1;
		}
		dayIndex += 1;
	}
	if (input.preferences.includeMockTests && dayCapacities.length > 0) {
		const lastDay = dayCapacities[dayCapacities.length - 1]!;
		const mockKey = stableTaskKey(input.planId, "mock-exam", "mock", "mock");
		tasks.push({
			id: newTaskId(),
			taskKey: mockKey,
			syllabusTopicId: "mock-exam",
			scheduledDate: formatYmd(lastDay.date),
			subject: "Mock",
			title: "Full-length mock examination",
			description: "Complete a timed mock test under exam conditions and review mistakes.",
			estimatedMinutes: Math.min(mockMinutes, lastDay.minutes) || 120,
			taskType: "mock",
			status: "pending",
		});
	}
	const weeklyTargets: WeeklyTarget[] = [];
	if (tasks.length > 0) {
		const byWeek = new Map<string, StudyTask[]>();
		for (const t of tasks) {
			const d = parseYmd(t.scheduledDate);
			if (!d) continue;
			const weekStart = addDays(d, -d.getDay());
			const key = formatYmd(weekStart);
			const list = byWeek.get(key) ?? [];
			list.push(t);
			byWeek.set(key, list);
		}
		let wn = 1;
		for (const [weekStart, weekTasks] of [...byWeek.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
			const start = parseYmd(weekStart)!;
			const end = addDays(start, 6);
			weeklyTargets.push({
				id: `week_${wn}`,
				weekStart,
				weekEnd: formatYmd(end),
				targetHours: Math.round(weekTasks.reduce((s, t) => s + t.estimatedMinutes, 0) / 60 * 10) / 10,
				subjectLabels: [...new Set(weekTasks.map((t) => t.subject))],
				taskIds: weekTasks.map((t) => t.id),
			});
			wn += 1;
		}
	}
	const pastDeadline = tasks.some((t) => {
		const d = parseYmd(t.scheduledDate);
		return d && d.getTime() > examInstant.getTime();
	});
	if (pastDeadline) {
		warnings.push({
			code: "deadline_tight",
			message: "Some tasks were scheduled after the examination date and were removed.",
		});
	}
	const filteredTasks = tasks.filter((t) => {
		const d = parseYmd(t.scheduledDate);
		return d && d.getTime() <= examInstant.getTime();
	});
	return { tasks: filteredTasks, weeklyTargets, warnings };
}