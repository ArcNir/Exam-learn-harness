import { DEFAULT_USER_PREFERENCES, type UserPreferences } from "@/src/core";
import { createExamPlan } from "@/src/server/exam-planner/service";
import { getExamEvent } from "@/src/server/time-till-exams";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
	const body = (await req.json().catch(() => ({}))) as {
		eventId?: unknown;
		preferences?: UserPreferences;
	};
	const eventId = typeof body.eventId === "string" ? body.eventId : "";
	const exam = getExamEvent(eventId);
	if (!exam) return Response.json({ error: "Exam not found." }, { status: 404 });
	const preferences = body.preferences ?? DEFAULT_USER_PREFERENCES;
	const plan = createExamPlan(exam, preferences);
	if ("error" in plan) return Response.json({ error: plan.error }, { status: plan.status });
	return Response.json({ plan }, { status: 201 });
}