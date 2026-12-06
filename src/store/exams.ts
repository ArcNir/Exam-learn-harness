import * as fs from "node:fs";
import * as path from "node:path";
import { PATHS } from "../../config.ts";
import { CURRENT_EXAM_RECORD_VERSION } from "../core/contracts/exam-planner.ts";
import type { ExamRecord } from "../core/contracts/exam-planner.ts";
import type { ExamStore } from "../core/ports.ts";
import { sortExams, validateExamDraft, type ExamPriority } from "../core/time-till.ts";
import { removeLeftoverTemps, writeFileAtomicSync } from "./atomic-write.ts";

function examFile(id: string): string {
	if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error(`Invalid exam id: ${id}`);
	return path.join(/* turbopackIgnore: true */ PATHS.exams, `${id}.json`);
}

function isPriority(value: unknown): value is ExamPriority {
	return value === "very-serious" || value === "serious" || value === "practice";
}

function sanitize(raw: unknown): ExamRecord | null {
	if (!raw || typeof raw !== "object") return null;
	const r = raw as Record<string, unknown>;
	if (typeof r.id !== "string" || !r.id) return null;
	const draft = validateExamDraft({
		name: typeof r.name === "string" ? r.name : "",
		examDate: typeof r.examDate === "string" ? r.examDate : "",
		priority: isPriority(r.priority) ? r.priority : "practice",
	});
	if (!draft.ok) return null;
	return {
		id: r.id,
		...draft.value,
		createdAt: typeof r.createdAt === "string" ? r.createdAt : new Date().toISOString(),
		updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : new Date().toISOString(),
		version: typeof r.version === "number" ? r.version : CURRENT_EXAM_RECORD_VERSION,
	};
}

function write(record: ExamRecord): void {
	fs.mkdirSync(PATHS.exams, { recursive: true });
	writeFileAtomicSync(examFile(record.id), `${JSON.stringify(record, null, "\t")}\n`);
}

export const examStore: ExamStore = {
	listExams(): ExamRecord[] {
		let names: string[];
		try {
			names = fs.readdirSync(PATHS.exams);
		} catch {
			return [];
		}
		const exams = names
			.filter((n) => n.endsWith(".json"))
			.map((n) => {
				try {
					return sanitize(JSON.parse(fs.readFileSync(path.join(PATHS.exams, n), "utf-8")));
				} catch {
					return null;
				}
			})
			.filter((e): e is ExamRecord => e !== null);
		return sortExams(exams) as ExamRecord[];
	},

	getExam(id: string): ExamRecord | null {
		try {
			return sanitize(JSON.parse(fs.readFileSync(examFile(id), "utf-8")));
		} catch {
			return null;
		}
	},

	saveExam(record: ExamRecord): void {
		write({ ...record, version: CURRENT_EXAM_RECORD_VERSION, updatedAt: new Date().toISOString() });
	},

	deleteExam(id: string): boolean {
		if (!/^[A-Za-z0-9_-]+$/.test(id)) return false;
		try {
			fs.rmSync(examFile(id), { force: true });
			removeLeftoverTemps(examFile(id));
			return true;
		} catch {
			return false;
		}
	},
};