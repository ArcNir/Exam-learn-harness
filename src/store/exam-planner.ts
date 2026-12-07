import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { PATHS } from "../../config.ts";
import {
	CURRENT_EXAM_PLAN_VERSION,
	DEFAULT_USER_PREFERENCES,
	type ExamPlanRecord,
	type ExamPlannerRunRecord,
} from "../core/contracts/exam-planner.ts";
import type {
	ExamPlannerRunPatch,
	ExamPlannerRunStore,
	ExamPlannerStore,
	ExamPlanSaveResult,
} from "../core/ports.ts";
import { writeFileAtomicSync } from "./atomic-write.ts";

const PLANS_DIR = PATHS.examPlanner;
const RUNS_DIR = path.join(/* turbopackIgnore: true */ PATHS.examPlanner, "runs");

function planFile(id: string): string {
	if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error(`Invalid plan id: ${id}`);
	return path.join(/* turbopackIgnore: true */ PLANS_DIR, `${id}.json`);
}

function runFile(id: string): string {
	if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error(`Invalid run id: ${id}`);
	return path.join(/* turbopackIgnore: true */ RUNS_DIR, `${id}.json`);
}

function sanitizePlan(raw: unknown): ExamPlanRecord | null {
	if (!raw || typeof raw !== "object") return null;
	const r = raw as ExamPlanRecord;
	if (typeof r.id !== "string" || typeof r.eventId !== "string") return null;
	return {
		...r,
		userPreferences: r.userPreferences ?? DEFAULT_USER_PREFERENCES,
		tasks: Array.isArray(r.tasks) ? r.tasks : [],
		weeklyTargets: Array.isArray(r.weeklyTargets) ? r.weeklyTargets : [],
		scheduleWarnings: Array.isArray(r.scheduleWarnings) ? r.scheduleWarnings : [],
		generation: r.generation ?? {},
		version: typeof r.version === "number" ? r.version : CURRENT_EXAM_PLAN_VERSION,
		revision: typeof r.revision === "number" ? r.revision : 0,
	};
}

function sanitizeRun(raw: unknown): ExamPlannerRunRecord | null {
	if (!raw || typeof raw !== "object") return null;
	const r = raw as ExamPlannerRunRecord;
	if (typeof r.id !== "string" || typeof r.planId !== "string") return null;
	return {
		...r,
		steps: Array.isArray(r.steps) ? r.steps : [],
	};
}

function writePlan(record: ExamPlanRecord): void {
	fs.mkdirSync(PLANS_DIR, { recursive: true });
	writeFileAtomicSync(planFile(record.id), `${JSON.stringify(record, null, "\t")}\n`);
}

function writeRun(record: ExamPlannerRunRecord): void {
	fs.mkdirSync(RUNS_DIR, { recursive: true });
	writeFileAtomicSync(runFile(record.id), `${JSON.stringify(record, null, "\t")}\n`);
}

export const examPlannerStore: ExamPlannerStore = {
	listPlans(): ExamPlanRecord[] {
		let names: string[];
		try {
			names = fs.readdirSync(PLANS_DIR);
		} catch {
			return [];
		}
		return names
			.filter((n) => n.endsWith(".json"))
			.map((n) => {
				try {
					return sanitizePlan(JSON.parse(fs.readFileSync(path.join(PLANS_DIR, n), "utf-8")));
				} catch {
					return null;
				}
			})
			.filter((p): p is ExamPlanRecord => p !== null);
	},

	getPlan(id: string): ExamPlanRecord | null {
		try {
			return sanitizePlan(JSON.parse(fs.readFileSync(planFile(id), "utf-8")));
		} catch {
			return null;
		}
	},

	getPlanByEventId(eventId: string): ExamPlanRecord | null {
		return this.listPlans().find((p) => p.eventId === eventId) ?? null;
	},

	savePlan(record: ExamPlanRecord, expectedRevision?: number): ExamPlanSaveResult {
		const existing = this.getPlan(record.id);
		if (expectedRevision !== undefined) {
			if (!existing) return { ok: false, reason: "not_found" };
			if (existing.revision !== expectedRevision) return { ok: false, reason: "conflict" };
		}
		const next: ExamPlanRecord = {
			...record,
			updatedAt: new Date().toISOString(),
			version: CURRENT_EXAM_PLAN_VERSION,
		};
		writePlan(next);
		return { ok: true, plan: next };
	},

	deletePlan(id: string): boolean {
		try {
			fs.rmSync(planFile(id), { force: true });
			return true;
		} catch {
			return false;
		}
	},
};

export const examPlannerRunStore: ExamPlannerRunStore = {
	createRun(init): ExamPlannerRunRecord {
		const now = new Date().toISOString();
		const record: ExamPlannerRunRecord = {
			...init,
			id: `eprun_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`,
			steps: [],
			createdAt: now,
			updatedAt: now,
		};
		writeRun(record);
		return record;
	},

	getRun(id: string): ExamPlannerRunRecord | null {
		try {
			return sanitizeRun(JSON.parse(fs.readFileSync(runFile(id), "utf-8")));
		} catch {
			return null;
		}
	},

	updateRun(id: string, patch: ExamPlannerRunPatch): ExamPlannerRunRecord | null {
		const existing = this.getRun(id);
		if (!existing) return null;
		const next: ExamPlannerRunRecord = {
			...existing,
			...patch,
			steps: patch.steps ?? existing.steps,
			updatedAt: new Date().toISOString(),
		};
		writeRun(next);
		return next;
	},
};