import { Type, type Static } from "typebox";
import type { SearchProvider } from "../../core/search.ts";
import type { ExamPlanRecord, ExamPlannerRunRecord } from "../../core/contracts/exam-planner.ts";
import { buildSearchQueries, identifyExamination } from "../../core/exam-planner/identify.ts";
import { buildEvidenceBundle, type RawEvidenceHit } from "../../core/exam-planner/research/evidence.ts";
import { heuristicSyllabusFromDefinition } from "../../core/exam-planner/research/heuristic-syllabus.ts";
import { assessSyllabusQuality, MAX_VALIDATION_SEARCH_ROUNDS } from "../../core/exam-planner/research/quality-gate.ts";
import { getExamDefinition } from "../../core/exam-planner/definitions/index.ts";
import { runSubmitAgent } from "../../agent/subagents/submit-agent.ts";
import { resolveRoleSpec } from "../../core/settings-resolution.ts";
import { piEngineForSpec } from "../../agent/models.ts";
import { searchProvider } from "../search.ts";
import { stores } from "../stores.ts";
import { getExamEvent } from "../time-till-exams.ts";

const ValidateSubmit = Type.Object({
	consolidatedTopicCount: Type.Number(),
	confidence: Type.Union([Type.Literal("high"), Type.Literal("medium"), Type.Literal("low")]),
	unresolvedIssues: Type.Array(Type.String()),
});
type ValidateSubmit = Static<typeof ValidateSubmit>;

export interface ResearchPipelineDeps {
	search?: () => SearchProvider | null;
	fetchPage?: (url: string) => Promise<string>;
	useLlm?: boolean;
}

const defaultDeps: ResearchPipelineDeps = {};

function appendStep(runId: string, phase: ExamPlannerRunRecord["phase"], message: string) {
	const run = stores.examPlannerRunStore.getRun(runId);
	if (!run) return;
	stores.examPlannerRunStore.updateRun(runId, {
		phase,
		steps: [...run.steps, { phase, message, at: new Date().toISOString() }],
	});
}

async function collectSearchHits(search: SearchProvider, queries: string[]): Promise<RawEvidenceHit[]> {
	const hits: RawEvidenceHit[] = [];
	const seen = new Set<string>();
	for (const query of queries.slice(0, 6)) {
		const results = await search.search(query, 5);
		for (const r of results) {
			if (seen.has(r.url)) continue;
			seen.add(r.url);
			hits.push({ title: r.title, url: r.url, snippet: r.snippet ?? r.title });
		}
	}
	return hits;
}

export async function runExamResearchPipeline(
	planId: string,
	runId: string,
	deps: ResearchPipelineDeps = defaultDeps,
): Promise<void> {
	const plan = stores.examPlannerStore.getPlan(planId);
	if (!plan) {
		stores.examPlannerRunStore.updateRun(runId, { status: "failed", error: "Plan not found." });
		return;
	}
	const exam = getExamEvent(plan.eventId);
	if (!exam) {
		stores.examPlannerRunStore.updateRun(runId, { status: "failed", error: "Exam not found." });
		return;
	}
	const identified = identifyExamination(exam, new Date());
	if (!identified.ok) {
		stores.examPlannerRunStore.updateRun(runId, { status: "failed", error: identified.error });
		return;
	}
	const definition = getExamDefinition(plan.examinationKey) ?? identified.value.definition;
	appendStep(runId, "searching", "Searching official and supplementary sources…");
	const searchFactory = deps.search ?? (() => searchProvider());
	const search = searchFactory();
	const queries = buildSearchQueries(definition, identified.value.year);
	let hits: RawEvidenceHit[] = [];
	if (search) {
		try {
			hits = await collectSearchHits(search, queries);
		} catch (e) {
			appendStep(runId, "searching", `Search error: ${e instanceof Error ? e.message : String(e)}`);
		}
	} else {
		appendStep(runId, "searching", "Search not configured — proceeding with limited evidence.");
	}
	let round = 0;
	while (hits.length < 3 && round < MAX_VALIDATION_SEARCH_ROUNDS && search) {
		round += 1;
		const extra = await collectSearchHits(search, [`${definition.displayName} syllabus phase 1 phase 2 filetype:pdf`, ...queries].slice(0, 3));
		hits = [...hits, ...extra];
	}
	appendStep(runId, "extracting", "Extracting syllabus topics from evidence…");
	const retrievedAt = new Date().toISOString();
	const evidence = buildEvidenceBundle(hits, retrievedAt);
	const nextResearchVersion = plan.researchVersion + 1;
	const { syllabus, validationReport: baseReport } = heuristicSyllabusFromDefinition(
		definition,
		evidence,
		nextResearchVersion,
	);
	appendStep(runId, "validating", "Validating syllabus coverage…");
	let confidence = baseReport.confidence;
	let unresolved: string[] = [...baseReport.unavailableOfficial];
	const settings = stores.settingsStore.readSettings();
	const extractorSpec = resolveRoleSpec("extractor", settings);
	const useLlm = deps.useLlm !== false && extractorSpec;
	if (useLlm && extractorSpec) {
		try {
			const engine = piEngineForSpec(extractorSpec, true);
			const snippetText = evidence.snippets.map((s) => s.text).join("\n---\n").slice(0, 12000);
			const validated = await runSubmitAgent<ValidateSubmit>({
				role: "auditor",
				toolName: "submit_syllabus_validation",
				toolDescription: "Submit syllabus validation assessment",
				parameters: ValidateSubmit,
				fill: (input) => ({
					consolidatedTopicCount: input.consolidatedTopicCount ?? syllabus.topics.length,
					confidence: input.confidence ?? "medium",
					unresolvedIssues: input.unresolvedIssues ?? [],
				}),
				systemPrompt:
					"You validate competitive-exam syllabus research. Never invent official requirements. Flag gaps and unresolved issues.",
				prompt: `Topics: ${syllabus.topics.length}. Evidence excerpts:\n${snippetText}\nSubmit validation.`,
				engine,
				signal: undefined,
				onStep() {},
				neverSubmitted: "Validation submit missing.",
			});
			confidence = validated.confidence;
			unresolved = [...unresolved, ...Array.from(validated.unresolvedIssues)];
		} catch {
			appendStep(runId, "validating", "LLM validation unavailable; using evidence-only validation.");
		}
	}
	const gate = assessSyllabusQuality(definition, syllabus, {
		...baseReport,
		confidence,
		unavailableOfficial: unresolved,
	});
	appendStep(runId, "organizing", "Organizing validated syllabus…");
	const validationReport = {
		...baseReport,
		confidence,
		unavailableOfficial: unresolved,
		completenessStatus: gate.completenessStatus,
	};
	const latest = stores.examPlannerStore.getPlan(planId) ?? plan;
	const nextPlan: ExamPlanRecord = {
		...latest,
		syllabus,
		validationReport,
		researchStatus: hits.length > 0 ? "complete" : "incomplete",
		validationStatus: gate.validationStatus,
		researchVersion: nextResearchVersion,
		revision: latest.revision + 1,
		generation: { phase: "research_done" },
	};
	stores.examPlannerRunStore.updateRun(runId, { phase: "saving" });
	appendStep(runId, "saving", "Saving researched syllabus…");
	const saved = stores.examPlannerStore.savePlan(nextPlan, latest.revision);
	if (!saved.ok) {
		stores.examPlannerRunStore.updateRun(runId, { status: "failed", error: "Failed to persist plan." });
		return;
	}
	stores.examPlannerRunStore.updateRun(runId, { status: "complete", phase: "done" });
}

export function startResearchRun(planId: string): ExamPlannerRunRecord | { error: string; status: number } {
	const plan = stores.examPlannerStore.getPlan(planId);
	if (!plan) return { error: "Plan not found.", status: 404 };
	if (plan.generation.lockToken && plan.generation.runId) {
		const run = stores.examPlannerRunStore.getRun(plan.generation.runId);
		if (run && run.status === "running") return { error: "Generation already in progress.", status: 409 };
	}
	const lockToken = `lock_${Date.now()}`;
	const run = stores.examPlannerRunStore.createRun({
		planId,
		kind: "research",
		phase: "collecting",
		status: "running",
		lockToken,
	});
	const locked: ExamPlanRecord = {
		...plan,
		researchStatus: "running",
		generation: { runId: run.id, phase: "research", startedAt: new Date().toISOString(), lockToken },
		revision: plan.revision + 1,
	};
	const saved = stores.examPlannerStore.savePlan(locked, plan.revision);
	if (!saved.ok) return { error: "Concurrent update conflict.", status: 409 };
	setImmediate(() => {
		void runExamResearchPipeline(planId, run.id).catch((e) => {
			stores.examPlannerRunStore.updateRun(run.id, {
				status: "failed",
				error: e instanceof Error ? e.message : String(e),
			});
		});
	});
	return run;
}