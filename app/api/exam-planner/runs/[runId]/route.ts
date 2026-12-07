import { stores } from "@/src/server";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ runId: string }> }) {
	const { runId } = await ctx.params;
	const run = stores.examPlannerRunStore.getRun(runId);
	if (!run) return Response.json({ error: "Not found" }, { status: 404 });
	return Response.json({ run });
}