import type { ExamPlanRecord, ExamPlannerRunRecord } from "../../core/contracts/exam-planner.ts";
import { reconcileTimetable } from "../../core/exam-planner/reconcile.ts";
import { generateSchedule } from "../../core/exam-planner/schedule/index.ts";
import { assessSyllabusQuality } from "../../core/exam-planner/research/quality-gate.ts";
import { getExamDefinition } from "../../core/exam-planner/definitions/index.ts";
import { stores } from "../stores.ts";

function appendStep(runId: string, phase: ExamPlannerRunRecord["phase"], message: string) {
	const run = stores.examPlannerRunStore.getRun(runId);
	if (!run) return;
	stores.examPlannerRunStore.updateRun(runId, {
		phase,
		steps: [...run.steps, { phase, message, at: new Date().toISOString() }],
	});
}

export function runTimetableGeneration(
	planId: string,
	runId: string,
	regenerate: boolean,
): void {
	const plan = stores.examPlannerStore.getPlan(planId);
	if (!plan) {
		stores.examPlannerRunStore.updateRun(runId, { status: "failed", error: "Plan not found." });
		return;
	}
	if (!plan.syllabus) {
		stores.examPlannerRunStore.updateRun(runId, { status: "failed", error: "Syllabus missing. Run research first." });
		return;
	}
	const definition = getExamDefinition(plan.examinationKey);
	if (definition && plan.validationReport) {
		const gate = assessSyllabusQuality(definition, plan.syllabus, plan.validationReport);
		if (!gate.canGenerateTimetable) {
			stores.examPlannerRunStore.updateRun(runId, {
				status: "failed",
				error: "Syllabus validation does not allow timetable generation.",
			});
			return;
		}
	}
	appendStep(runId, "scheduling", regenerate ? "Regenerating remaining timetable…" : "Calculating preparation schedule…");
	const now = new Date();
	const input = {
		planId: plan.id,
		examinationDate: plan.examinationDate,
		now,
		preferences: plan.userPreferences,
		syllabus: plan.syllabus,
	};
	const output = regenerate
		? reconcileTimetable({ ...input, priorTasks: plan.tasks })
		: generateSchedule(input);
	appendStep(runId, "saving", "Saving timetable…");
	const latest = stores.examPlannerStore.getPlan(planId) ?? plan;
	const next: ExamPlanRecord = {
		...latest,
		tasks: output.tasks,
		weeklyTargets: output.weeklyTargets,
		scheduleWarnings: output.warnings,
		planningStatus: "complete",
		timetableVersion: latest.timetableVersion + 1,
		revision: latest.revision + 1,
		generation: { phase: "timetable_done" },
	};
	const saved = stores.examPlannerStore.savePlan(next, latest.revision);
	if (!saved.ok) {
		stores.examPlannerRunStore.updateRun(runId, { status: "failed", error: "Failed to persist timetable." });
		return;
	}
	stores.examPlannerRunStore.updateRun(runId, { status: "complete", phase: "done" });
}

export function startTimetableRun(planId: string, regenerate: boolean): ExamPlannerRunRecord | { error: string; status: number } {
	const plan = stores.examPlannerStore.getPlan(planId);
	if (!plan) return { error: "Plan not found.", status: 404 };
	if (plan.generation.lockToken && plan.generation.runId) {
		const run = stores.examPlannerRunStore.getRun(plan.generation.runId);
		if (run && run.status === "running") return { error: "Generation already in progress.", status: 409 };
	}
	const lockToken = `lock_${Date.now()}`;
	const run = stores.examPlannerRunStore.createRun({
		planId,
		kind: regenerate ? "timetable_regenerate" : "timetable_generate",
		phase: "collecting",
		status: "running",
		lockToken,
	});
	const locked: ExamPlanRecord = {
		...plan,
		planningStatus: "running",
		generation: { runId: run.id, phase: "timetable", startedAt: new Date().toISOString(), lockToken },
		revision: plan.revision + 1,
	};
	const saved = stores.examPlannerStore.savePlan(locked, plan.revision);
	if (!saved.ok) return { error: "Concurrent update conflict.", status: 409 };
	setImmediate(() => {
		try {
			runTimetableGeneration(planId, run.id, regenerate);
		} catch (e) {
			stores.examPlannerRunStore.updateRun(run.id, {
				status: "failed",
				error: e instanceof Error ? e.message : String(e),
			});
		}
	});
	return run;
}