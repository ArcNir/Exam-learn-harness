"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ExamPlanSummary } from "@/src/core";

export function useExamPlanSummaries(examIds: readonly string[] | null) {
	const [summaries, setSummaries] = useState<Record<string, ExamPlanSummary | null>>({});
	const [loading, setLoading] = useState(false);
	const idsKey = useMemo(() => (examIds && examIds.length > 0 ? examIds.join("\0") : ""), [examIds]);

	const reload = useCallback(async () => {
		const ids = idsKey ? idsKey.split("\0") : [];
		if (ids.length === 0) {
			setSummaries({});
			return;
		}
		setLoading(true);
		const entries = await Promise.all(
			ids.map(async (id) => {
				const res = await fetch(`/api/exam-planner/plans/by-event/${encodeURIComponent(id)}`, {
					cache: "no-store",
				});
				if (!res.ok) return [id, null] as const;
				const body = (await res.json()) as { summary: ExamPlanSummary | null };
				return [id, body.summary] as const;
			}),
		);
		setSummaries(Object.fromEntries(entries));
		setLoading(false);
	}, [idsKey]);

	useEffect(() => {
		void reload();
	}, [reload]);

	return { summaries, loading, reload };
}

export async function pollRunUntilSettled(runId: string, onTick?: (phase: string) => void): Promise<"complete" | "failed"> {
	for (;;) {
		const res = await fetch(`/api/exam-planner/runs/${encodeURIComponent(runId)}`, { cache: "no-store" });
		if (!res.ok) return "failed";
		const body = (await res.json()) as { run?: { status: string; phase: string; error?: string } };
		const run = body.run;
		if (!run) return "failed";
		onTick?.(run.phase);
		if (run.status === "complete") return "complete";
		if (run.status === "failed") return "failed";
		await new Promise((r) => setTimeout(r, 800));
	}
}