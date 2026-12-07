/** Stable task identity for regeneration reconciliation (browser-safe). */

export function stableTaskKey(
	examPlanId: string,
	syllabusTopicId: string,
	taskType: string,
	phase: string,
): string {
	const raw = `${examPlanId}\0${syllabusTopicId}\0${taskType}\0${phase}`;
	let hash = 0;
	for (let i = 0; i < raw.length; i += 1) {
		hash = (hash * 31 + raw.charCodeAt(i)) | 0;
	}
	const h = (hash >>> 0).toString(36);
	return `tk_${h}`;
}