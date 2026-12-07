"use client";

import { useState } from "react";
import {
	DEFAULT_USER_PREFERENCES,
	type PreparationLevel,
	type UserPreferences,
	type Weekday,
} from "@/src/core";
import { ConnectionDialog, ConnectionFooter } from "@/components/settings/connection-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CloseOutcome } from "@/components/interaction-layers";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function PlannerConfigModal({
	examName,
	busy,
	onClose,
	onSubmit,
}: {
	examName: string;
	busy: boolean;
	onClose: () => void;
	onSubmit: (prefs: UserPreferences) => void | Promise<void>;
}) {
	const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_USER_PREFERENCES);

	const requestClose = (): CloseOutcome => {
		if (busy) return "blocked";
		onClose();
		return "closed";
	};

	const setHours = (day: number, hours: number) => {
		const weekdayHours = [...prefs.weekdayHours];
		weekdayHours[day] = hours;
		setPrefs({ ...prefs, weekdayHours });
	};

	const toggleRestDay = (day: Weekday) => {
		const restDays = prefs.restDays.includes(day)
			? prefs.restDays.filter((d) => d !== day)
			: [...prefs.restDays, day];
		setPrefs({ ...prefs, restDays });
	};

	return (
		<ConnectionDialog
			busy={busy}
			label="Study plan configuration"
			testid="planner-config-dialog"
			backdropTestid="planner-config-backdrop"
			onClose={requestClose}
		>
			<div className="font-ui max-w-lg">
				<h2 className="font-title text-2xl tracking-tight text-foreground">Plan preparation</h2>
				<p className="mt-1 text-sm text-muted-foreground">{examName}</p>
				<div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
					{WEEKDAY_LABELS.map((label, day) => (
						<label key={label} className="flex flex-col gap-1 text-xs">
							<span className="text-muted-foreground">{label} hrs</span>
							<Input
								type="number"
								min={0}
								max={16}
								step={0.5}
								data-testid={`planner-hours-${day}`}
								disabled={busy}
								value={prefs.weekdayHours[day] ?? 0}
								onChange={(e) => setHours(day, Number(e.target.value))}
							/>
						</label>
					))}
				</div>
				<div className="mt-4 flex flex-wrap gap-2">
					{WEEKDAY_LABELS.map((label, day) => (
						<Button
							key={label}
							type="button"
							size="sm"
							variant={prefs.restDays.includes(day as Weekday) ? "default" : "outline"}
							data-testid={`planner-rest-${day}`}
							disabled={busy}
							onClick={() => toggleRestDay(day as Weekday)}
						>
							Rest {label}
						</Button>
					))}
				</div>
				<label className="mt-4 flex flex-col gap-1 text-xs">
					<span className="text-muted-foreground">Preparation level</span>
					<select
						className="rounded-md border border-border bg-card px-2 py-1.5 text-sm"
						data-testid="planner-prep-level"
						disabled={busy}
						value={prefs.preparationLevel}
						onChange={(e) => setPrefs({ ...prefs, preparationLevel: e.target.value as PreparationLevel })}
					>
						<option value="beginner">Beginner</option>
						<option value="intermediate">Intermediate</option>
						<option value="advanced">Advanced</option>
					</select>
				</label>
				<div className="mt-3 flex flex-col gap-2 text-sm">
					<label className="flex items-center gap-2">
						<input
							type="checkbox"
							data-testid="planner-include-revision"
							checked={prefs.includeRevision}
							disabled={busy}
							onChange={(e) => setPrefs({ ...prefs, includeRevision: e.target.checked })}
						/>
						Include revision sessions
					</label>
					<label className="flex items-center gap-2">
						<input
							type="checkbox"
							data-testid="planner-include-mock"
							checked={prefs.includeMockTests}
							disabled={busy}
							onChange={(e) => setPrefs({ ...prefs, includeMockTests: e.target.checked })}
						/>
						Include mock tests
					</label>
				</div>
			</div>
			<ConnectionFooter testid="planner-config-footer">
				<Button type="button" variant="outline" size="sm" disabled={busy} onClick={onClose}>
					Cancel
				</Button>
				<Button
					type="button"
					size="sm"
					data-testid="planner-config-submit"
					disabled={busy}
					onClick={() => void onSubmit(prefs)}
				>
					Continue
				</Button>
			</ConnectionFooter>
		</ConnectionDialog>
	);
}