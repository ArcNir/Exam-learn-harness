"use client";

import {
	countdownState,
	formatCountdownDisplay,
	formatExamDateLabel,
	priorityLabel,
	type ExamEvent,
	type ExamPriority,
} from "@/src/core";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";

function priorityBadgeColor(priority: ExamPriority): string | undefined {
	switch (priority) {
		case "very-serious":
			return "var(--color-error)";
		case "serious":
			return undefined;
		case "practice":
			return undefined;
	}
}

export function ExamCountdownList({
	exams,
	now,
	onEdit,
}: {
	exams: readonly ExamEvent[];
	now: Date;
	onEdit: (exam: ExamEvent) => void;
}) {
	if (exams.length === 0) {
		return (
			<p data-testid="exam-list-empty" className="text-sm text-muted-foreground">
				No exams yet. Add one to start a countdown.
			</p>
		);
	}

	return (
		<ul data-testid="exam-list" className="flex flex-col gap-3">
			{exams.map((exam) => {
				const state = countdownState(now, exam.examDate);
				const display = formatCountdownDisplay(state);
				const isPast = state.phase === "past";
				return (
					<li key={exam.id}>
						<button
							type="button"
							data-testid={`exam-card-${exam.id}`}
							onClick={() => onEdit(exam)}
							className={cn(
								"flex w-full items-center justify-between gap-4 rounded-lg border bg-card p-4 text-left transition-colors hover:bg-accent/40",
								isPast && "opacity-70",
							)}
						>
							<div className="min-w-0 flex flex-col items-start gap-1.5">
								<span className="font-ui text-sm font-medium text-foreground">{exam.name}</span>
								<span className="text-xs text-muted-foreground">{formatExamDateLabel(exam.examDate)}</span>
								<StatusBadge text={priorityLabel(exam.priority)} color={priorityBadgeColor(exam.priority)} />
							</div>
							<span
								data-testid={`exam-countdown-${exam.id}`}
								className={cn(
									"shrink-0 font-mono text-lg tabular-nums",
									state.phase === "today" && "text-error",
									state.phase === "past" && "text-muted-foreground",
								)}
							>
								{display}
							</span>
						</button>
					</li>
				);
			})}
		</ul>
	);
}