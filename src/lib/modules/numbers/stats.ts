import { SRS } from '#lib/srs/config.ts';
import type { CardState } from '#lib/srs/types.ts';
import { NUMBER_SETS } from './sets';

export interface Totals {
	answers: number;
	correct: number;
	/** 0–1, or null before the first answer. */
	accuracy: number | null;
	/** Average thinking time over practised numbers, or null. */
	avgThinkMs: number | null;
	numbersSeen: number;
}

export interface SetStats extends Totals {
	id: string;
	label: string;
	size: number;
}

function summarize(states: CardState[]): Totals {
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
		numbersSeen: states.filter((s) => s.seen > 0).length
	};
}

export function totals(states: CardState[]): Totals {
	return summarize(states);
}

export function perSet(states: CardState[]): SetStats[] {
	return NUMBER_SETS.map((set) => ({
		id: set.id,
		label: set.label,
		size: set.numbers().length,
		...summarize(states.filter((s) => set.contains(Number(s.itemId))))
	}));
}

/**
 * How much a number needs practice, higher = more. Combines low strength,
 * the share of wrong answers and slow thinking time.
 */
export function weakness(state: CardState): number {
	const strengthPart = 1 - state.strength / SRS.maxStrength;
	const wrongPart = state.seen > 0 ? state.wrong / state.seen : 0;
	const slowPart =
		state.avgThinkMs === null ? 1 : Math.min(1, state.avgThinkMs / (SRS.okBelowMs * 2));
	return strengthPart * 0.5 + wrongPart * 0.3 + slowPart * 0.2;
}

/** The practised numbers that most need work, weakest first. */
export function needsPractice(states: CardState[], limit = 10): CardState[] {
	return states
		.filter((s) => s.seen > 0 && s.strength < SRS.maxStrength)
		.sort((a, b) => weakness(b) - weakness(a))
		.slice(0, limit);
}

export function formatSeconds(ms: number | null): string {
	return ms === null ? '–' : `${(ms / 1000).toFixed(1)} s`;
}

export function formatPercent(ratio: number | null): string {
	return ratio === null ? '–' : `${Math.round(ratio * 100)}%`;
}
