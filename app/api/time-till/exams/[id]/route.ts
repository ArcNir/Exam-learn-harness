import { validateExamDraft, type ExamDraft } from "@/src/core";
import { deleteExamEvent, getExamEvent, updateExam } from "@/src/server/time-till-exams";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
	const { id } = await ctx.params;
	const exam = getExamEvent(id);
	if (!exam) return Response.json({ error: "Not found" }, { status: 404 });
	return Response.json({ exam });
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
	const { id } = await ctx.params;
	const body = (await req.json().catch(() => ({}))) as Partial<ExamDraft>;
	const draft: ExamDraft = {
		name: typeof body.name === "string" ? body.name : "",
		examDate: typeof body.examDate === "string" ? body.examDate : "",
		priority:
			body.priority === "very-serious" || body.priority === "serious" || body.priority === "practice"
				? body.priority
				: "practice",
	};
	const validated = validateExamDraft(draft);
	if (!validated.ok) {
		return Response.json({ error: validated.error }, { status: 400 });
	}
	const result = updateExam(id, validated.value);
	if ("error" in result) {
		const status = result.error === "Exam not found." ? 404 : 400;
		return Response.json({ error: result.error }, { status });
	}
	return Response.json({ exam: result });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
	const { id } = await ctx.params;
	if (!deleteExamEvent(id)) return Response.json({ error: "Not found" }, { status: 404 });
	return Response.json({ ok: true });
}