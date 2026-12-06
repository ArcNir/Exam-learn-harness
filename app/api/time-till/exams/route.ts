import { validateExamDraft, type ExamDraft } from "@/src/core";
import { createExam, listExamEvents } from "@/src/server/time-till-exams";

export const dynamic = "force-dynamic";

export async function GET() {
	return Response.json({ exams: listExamEvents() });
}

export async function POST(req: Request) {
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
	const result = createExam(validated.value);
	if ("error" in result) {
		return Response.json({ error: result.error }, { status: 400 });
	}
	return Response.json({ exam: result }, { status: 201 });
}