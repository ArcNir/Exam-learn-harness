"use client";

import { PencilIcon } from "lucide-react";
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

function ExamCountdownCard({
	exam,
	now,
	onEdit,
	hasTimetable,
	onPlan,
	onTimetable,
	planBusy,
}: {
	exam: ExamEvent;
	now: Date;
	onEdit: (exam: ExamEvent) => void;
	hasTimetable: boolean;
	onPlan: (exam: ExamEvent) => void;
	onTimetable: (exam: ExamEvent) => void;
	planBusy?: boolean;
}) {
	const state = countdownState(now, exam.examDate);
	const display = formatCountdownDisplay(state);
	const isPast = state.phase === "past";

	return (
		<div
			data-testid={`exam-card-${exam.id}`}
			className={cn(
				"group relative flex min-h-[8.5rem] flex-col gap-2 rounded-lg border border-border bg-card p-4 transition-colors hover:border-muted-foreground/50",
				isPast && "opacity-70",
			)}
		>
			<div className="absolute left-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(pointer:coarse)]:opacity-100">
				{hasTimetable ? (
					<button
						type="button"
						data-testid={`exam-timetable-${exam.id}`}
						aria-label="Open timetable"
						disabled={planBusy}
						onClick={() => onTimetable(exam)}
						className="rounded-md border border-border/70 bg-card/80 px-2 py-1 text-xs font-medium text-foreground backdrop-blur hover:bg-accent"
					>
						Timetable
					</button>
				) : (
					<button
						type="button"
						data-testid={`exam-plan-${exam.id}`}
						aria-label="Create study plan"
						disabled={planBusy}
						onClick={() => onPlan(exam)}
						className="rounded-md border border-border/70 bg-card/80 px-2 py-1 text-xs font-medium text-foreground backdrop-blur hover:bg-accent"
					>
						Plan
					</button>
				)}
			</div>
			<button
				type="button"
				data-testid={`exam-edit-${exam.id}`}
				aria-label="Edit exam"
				onClick={() => onEdit(exam)}
				className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-md border border-border/70 bg-card/80 text-muted-foreground opacity-0 backdrop-blur transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
			>
				<PencilIcon className="size-3.5" aria-hidden />
			</button>
			<span
				data-testid={`exam-countdown-${exam.id}`}
				className={cn(
					"font-mono text-xl tabular-nums",
					state.phase === "today" && "text-error",
					state.phase === "past" && "text-muted-foreground",
				)}
			>
				{display}
			</span>
			<div className="mt-auto flex min-w-0 flex-col items-start gap-1.5">
				<span className="line-clamp-2 font-ui text-sm font-medium text-foreground">{exam.name}</span>
				<span className="text-xs text-muted-foreground">{formatExamDateLabel(exam.examDate)}</span>
				<StatusBadge text={priorityLabel(exam.priority)} color={priorityBadgeColor(exam.priority)} />
			</div>
		</div>
	);
}

export function ExamCountdownList({
	exams,
	now,
	onEdit,
	planSummaries,
	onPlan,
	onTimetable,
	planBusy,
}: {
	exams: readonly ExamEvent[];
	now: Date;
	onEdit: (exam: ExamEvent) => void;
	planSummaries?: Record<string, { hasTimetable: boolean } | null | undefined>;
	onPlan: (exam: ExamEvent) => void;
	onTimetable: (exam: ExamEvent) => void;
	planBusy?: boolean;
}) {
	if (exams.length === 0) {
		return (
			<p data-testid="exam-list-empty" className="text-sm text-muted-foreground">
				No exams yet. Add one to start a countdown.
			</p>
		);
	}

	return (
		<ul data-testid="exam-list" className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
			{exams.map((exam) => (
				<li key={exam.id} className="min-w-0">
					<ExamCountdownCard
						exam={exam}
						now={now}
						onEdit={onEdit}
						hasTimetable={planSummaries?.[exam.id]?.hasTimetable === true}
						onPlan={onPlan}
						onTimetable={onTimetable}
						planBusy={planBusy}
					/>
				</li>
			))}
		</ul>
	);
}