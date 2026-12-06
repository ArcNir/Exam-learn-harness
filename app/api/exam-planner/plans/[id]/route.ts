import { computeProgressMetrics } from "@/src/core";
import { getPlan } from "@/src/server/exam-planner/service";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
	const { id } = await ctx.params;
	const plan = getPlan(id);
	if (!plan) return Response.json({ error: "Not found" }, { status: 404 });
	const progress = computeProgressMetrics(plan.tasks);
	return Response.json({ plan, progress });
}