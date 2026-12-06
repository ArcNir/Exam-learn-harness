import * as crypto from "node:crypto";
import {
	CURRENT_EXAM_PLAN_VERSION,
	DEFAULT_USER_PREFERENCES,
	type ExamPlanRecord,
	type ExamPlanSummary,
	type UserPreferences,
} from "../../core/contracts/exam-planner.ts";
import { identifyExamination } from "../../core/exam-planner/identify.ts";
import { computeProgressMetrics, planHasTimetable } from "../../core/exam-planner/progress.ts";
import type { ExamEvent } from "../../core/time-till.ts";
import { stores } from "../stores.ts";

export function planSummaryForEvent(eventId: string): ExamPlanSummary | null {
	const plan = stores.examPlannerStore.getPlanByEventId(eventId);
	if (!plan) return null;
	const progress = computeProgressMetrics(plan.tasks);
	return {
		planId: plan.id,
		eventId: plan.eventId,
		hasTimetable: planHasTimetable(plan),
		researchStatus: plan.researchStatus,
		planningStatus: plan.planningStatus,
		completionPercent: progress.completionPercent,
	};
}

export function createExamPlan(
	exam: ExamEvent,
	preferences: UserPreferences = DEFAULT_USER_PREFERENCES,
): ExamPlanRecord | { error: string; status: number } {
	const existing = stores.examPlannerStore.getPlanByEventId(exam.id);
	if (existing) return { error: "A plan already exists for this exam.", status: 409 };
	const identified = identifyExamination(exam, new Date());
	if (!identified.ok) return { error: identified.error, status: 400 };
	const now = new Date().toISOString();
	const plan: ExamPlanRecord = {
		id: `eplan_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`,
		eventId: exam.id,
		examinationKey: identified.value.examinationKey,
		examinationName: identified.value.examinationName,
		examinationDate: identified.value.examinationDate,
		dateConfidence: identified.value.dateConfidence,
		researchStatus: "idle",
		validationStatus: "idle",
		planningStatus: "idle",
		researchVersion: 0,
		timetableVersion: 0,
		revision: 0,
		userPreferences: preferences,
		tasks: [],
		weeklyTargets: [],
		scheduleWarnings: [],
		generation: {},
		createdAt: now,
		updatedAt: now,
		version: CURRENT_EXAM_PLAN_VERSION,
	};
	const saved = stores.examPlannerStore.savePlan(plan);
	if (!saved.ok) return { error: "Failed to save plan.", status: 500 };
	return saved.plan;
}

export function updatePlanPreferences(
	planId: string,
	preferences: UserPreferences,
	expectedRevision: number,
): ExamPlanRecord | { error: string; status: number } {
	const plan = stores.examPlannerStore.getPlan(planId);
	if (!plan) return { error: "Plan not found.", status: 404 };
	const next: ExamPlanRecord = { ...plan, userPreferences: preferences, revision: plan.revision + 1 };
	const saved = stores.examPlannerStore.savePlan(next, expectedRevision);
	if (!saved.ok) return { error: "Concurrent update conflict.", status: 409 };
	return saved.plan;
}

export function getPlan(planId: string): ExamPlanRecord | null {
	return stores.examPlannerStore.getPlan(planId);
}

export function patchTaskCompletion(
	planId: string,
	taskId: string,
	completed: boolean,
	expectedRevision: number,
): ExamPlanRecord | { error: string; status: number } {
	const plan = stores.examPlannerStore.getPlan(planId);
	if (!plan) return { error: "Plan not found.", status: 404 };
	const tasks = plan.tasks.map((t) => {
		if (t.id !== taskId) return t;
		if (completed) {
			return {
				...t,
				status: "completed" as const,
				completionTimestamp: new Date().toISOString(),
			};
		}
		return { ...t, status: "pending" as const, completionTimestamp: undefined };
	});
	const next: ExamPlanRecord = { ...plan, tasks, revision: plan.revision + 1 };
	const saved = stores.examPlannerStore.savePlan(next, expectedRevision);
	if (!saved.ok) return { error: "Concurrent update conflict.", status: 409 };
	return saved.plan;
}