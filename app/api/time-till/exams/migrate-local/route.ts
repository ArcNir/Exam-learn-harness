import { migrateLocalExams } from "@/src/server/time-till-exams";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
	const body = (await req.json().catch(() => ({}))) as { exams?: unknown };
	const result = migrateLocalExams(body.exams ?? []);
	return Response.json(result);
}