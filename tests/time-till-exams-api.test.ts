import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

let tmp: string;

describe("time-till exams server", () => {
	before(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lh-exam-api-"));
		process.env.LH_DATA_DIR = tmp;
	});

	after(() => {
		fs.rmSync(tmp, { recursive: true, force: true });
		delete process.env.LH_DATA_DIR;
	});

	it("creates and lists exams", async () => {
		const { createExam, listExamEvents, migrateLocalExams } = await import("../src/server/time-till-exams.ts");
		const r = createExam({ name: "RBI Grade B 2027", examDate: "2027-08-01", priority: "serious" });
		assert.ok(!("error" in r));
		assert.equal(listExamEvents().length, 1);
		const migrated = migrateLocalExams([
			{ id: "legacy_1", name: "RBI Grade B 2026", examDate: "2026-08-01", priority: "practice" },
		]);
		assert.equal(migrated.imported, 1);
		assert.equal(listExamEvents().length, 2);
	});
});