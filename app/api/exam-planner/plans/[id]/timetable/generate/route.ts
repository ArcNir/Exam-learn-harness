import { startTimetableRun } from "@/src/server/exam-planner/planning-pipeline";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
	const { id } = await ctx.params;
	const result = startTimetableRun(id, false);
	if ("error" in result && !("id" in result)) {
		return Response.json({ error: result.error }, { status: result.status });
	}
	return Response.json({ runId: result.id, run: result });
}