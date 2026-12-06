import { computeProgressMetrics } from "@/src/core";
import { planSummaryForEvent } from "@/src/server/exam-planner/service";
import { stores } from "@/src/server";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ eventId: string }> }) {
	const { eventId } = await ctx.params;
	const summary = planSummaryForEvent(eventId);
	if (!summary) return Response.json({ summary: null });
	const plan = stores.examPlannerStore.getPlanByEventId(eventId);
	const progress = plan ? computeProgressMetrics(plan.tasks) : null;
	return Response.json({ summary, progress, revision: plan?.revision ?? 0 });
}