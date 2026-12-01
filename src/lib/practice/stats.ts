import { SRS } from '#lib/srs/config.ts';
import type { CardState, PracticeSession } from '#lib/srs/types.ts';
import { setMastery, type SetMastery } from './mastery.ts';
import type { PracticeSet } from './practice.svelte.ts';

export interface Totals {
	answers: number;
	correct: number;
	/** 0–1, or null before the first answer. */
	accuracy: number | null;
	/** Average thinking time over practised items, or null. */
	avgThinkMs: number | null;
	itemsSeen: number;
}

export interface SetStats extends Totals {
	id: string;
	label: string;
	size: number;
	mastery: SetMastery;
}

export function totals(states: CardState[]): Totals {
	const answers = states.reduce((sum, s) => sum + s.seen, 0);
	const correct = states.reduce((sum, s) => sum + s.correct, 0);
	const timed = states.filter((s) => s.avgThinkMs !== null);
	return {
		answers,
		correct,
		accuracy: answers > 0 ? correct / answers : null,
		avgThinkMs:
			timed.length > 0
				? Math.round(timed.reduce((sum, s) => sum + s.avgThinkMs!, 0) / timed.length)
				: null,
		itemsSeen: states.filter((s) => s.seen > 0).length
	};
}

/** The same figures for each set. An item in two sets counts in both. */
export function perSet(states: CardState[], sets: PracticeSet[]): SetStats[] {
	return sets.map((set) => {
		const members = new Set(set.items());
		return {
			id: set.id,
			label: set.label,
			size: members.size,
			mastery: setMastery(members, states),
			...totals(states.filter((s) => members.has(s.itemId)))
		};
	});
}

/**
 * How much an item needs practice, higher = more. Combines low strength,
 * the share of wrong answers and slow thinking time.
 */
export function weakness(state: CardState): number {
	const strengthPart = 1 - state.strength / SRS.maxStrength;
	const wrongPart = state.seen > 0 ? state.wrong / state.seen : 0;
	const slowPart =
		state.avgThinkMs === null ? 1 : Math.min(1, state.avgThinkMs / (SRS.okBelowMs * 2));
	return strengthPart * 0.5 + wrongPart * 0.3 + slowPart * 0.2;
}

/** The practised items that most need work, weakest first. */
export function needsPractice(states: CardState[], limit = 10): CardState[] {
	return states
		.filter((s) => s.seen > 0 && s.strength < SRS.maxStrength)
		.sort((a, b) => weakness(b) - weakness(a))
		.slice(0, limit);
}

/** Active time over a list of sessions, and whether part of it is an estimate. */
export function timePractised(sessions: PracticeSession[]): { activeMs: number; estimated: boolean } {
	return {
		activeMs: sessions.reduce((sum, session) => sum + session.activeMs, 0),
		estimated: sessions.some((session) => session.estimated)
	};
}

/** "45 s", "12 min", "1 h 05 min". */
export function formatDuration(ms: number): string {
	const seconds = Math.round(ms / 1000);
	if (seconds < 60) return `${seconds} s`;
	const minutes = Math.round(seconds / 60);
	if (minutes < 60) return `${minutes} min`;
	return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** "3 Dec 2026". */
export function formatDate(iso: string): string {
	return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatSeconds(ms: number | null): string {
	return ms === null ? '–' : `${(ms / 1000).toFixed(1)} s`;
}

export function formatPercent(ratio: number | null): string {
	return ratio === null ? '–' : `${Math.round(ratio * 100)}%`;
}
