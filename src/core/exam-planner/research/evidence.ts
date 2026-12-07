import type { SourceReference } from "../../contracts/exam-planner.ts";

export interface RawEvidenceHit {
	readonly title: string;
	readonly url: string;
	readonly snippet: string;
}

export interface EvidenceBundle {
	readonly sources: SourceReference[];
	readonly snippets: readonly { sourceId: string; text: string }[];
}

export function buildEvidenceBundle(hits: readonly RawEvidenceHit[], retrievedAt: string): EvidenceBundle {
	const sources: SourceReference[] = [];
	const snippets: { sourceId: string; text: string }[] = [];
	hits.forEach((hit, index) => {
		const sourceId = `src_${index + 1}`;
		sources.push({
			sourceId,
			title: hit.title,
			url: hit.url,
			sourceType: inferSourceType(hit.url),
			retrievedAt,
			topicIds: [],
		});
		snippets.push({ sourceId, text: `${hit.title}\n${hit.snippet}`.slice(0, 8000) });
	});
	return { sources, snippets };
}

function inferSourceType(url: string): string {
	if (/rbi\.org\.in/i.test(url)) return "official_regulator";
	if (/\.gov\.in/i.test(url)) return "government";
	if (/pib\.gov\.in/i.test(url)) return "press_release";
	return "web";
}