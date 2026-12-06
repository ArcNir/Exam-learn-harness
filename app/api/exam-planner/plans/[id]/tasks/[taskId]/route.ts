import { patchTaskCompletion } from "@/src/server/exam-planner/service";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string; taskId: string }> }) {
	const { id, taskId } = await ctx.params;
	const body = (await req.json().catch(() => ({}))) as { completed?: unknown; expectedRevision?: unknown };
	const completed = body.completed === true;
	const expectedRevision = typeof body.expectedRevision === "number" ? body.expectedRevision : 0;
	const plan = patchTaskCompletion(id, taskId, completed, expectedRevision);
	if ("error" in plan) return Response.json({ error: plan.error }, { status: plan.status });
	return Response.json({ plan });
}