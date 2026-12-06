import type { UserPreferences } from "@/src/core";
import { updatePlanPreferences } from "@/src/server/exam-planner/service";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
	const { id } = await ctx.params;
	const body = (await req.json().catch(() => ({}))) as {
		preferences?: UserPreferences;
		expectedRevision?: number;
	};
	if (!body.preferences) return Response.json({ error: "preferences required" }, { status: 400 });
	const expectedRevision = typeof body.expectedRevision === "number" ? body.expectedRevision : 0;
	const plan = updatePlanPreferences(id, body.preferences, expectedRevision);
	if ("error" in plan) return Response.json({ error: plan.error }, { status: plan.status });
	return Response.json({ plan });
}