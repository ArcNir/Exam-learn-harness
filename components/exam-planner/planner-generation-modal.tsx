"use client";

import { ConnectionDialog } from "@/components/settings/connection-controls";
import type { CloseOutcome } from "@/components/interaction-layers";

const PHASE_LABELS: Record<string, string> = {
	collecting: "Collecting examination details",
	searching: "Searching official and supplementary sources",
	extracting: "Extracting the syllabus",
	validating: "Validating syllabus completeness",
	organizing: "Organising topics",
	scheduling: "Calculating the preparation schedule",
	saving: "Saving the timetable",
	done: "Complete",
};

export function PlannerGenerationModal({
	phase,
	error,
	busy,
	onClose,
}: {
	phase: string;
	error?: string | null;
	busy: boolean;
	onClose: () => void;
}) {
	const requestClose = (): CloseOutcome => {
		if (busy) return "blocked";
		onClose();
		return "closed";
	};

	return (
		<ConnectionDialog
			busy={busy}
			label="Generating study plan"
			testid="planner-generation-dialog"
			backdropTestid="planner-generation-backdrop"
			onClose={requestClose}
		>
			<div className="font-ui">
				<h2 className="font-title text-xl text-foreground">Building your timetable</h2>
				<p className="mt-3 text-sm text-foreground" data-testid="planner-generation-phase">
					{PHASE_LABELS[phase] ?? phase}
				</p>
				{error && (
					<p role="alert" className="mt-2 text-sm text-destructive" data-testid="planner-generation-error">
						{error}
					</p>
				)}
			</div>
		</ConnectionDialog>
	);
}