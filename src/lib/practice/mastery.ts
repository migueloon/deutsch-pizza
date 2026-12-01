import { MASTERY } from '#lib/srs/config.ts';
import type { CardState } from '#lib/srs/types.ts';

export function isMastered(state: CardState | undefined): boolean {
	return state !== undefined && state.strength >= MASTERY.itemStrength;
}

export interface SetMastery {
	/** Items in the set. */
	size: number;
	practised: number;
	mastered: number;
	/** How many items must be mastered for the set to count as mastered. */
	needed: number;
	/** The set is mastered right now. */
	done: boolean;
	/** Active time and answers spent on the set's items so far. */
	activeMs: number;
	answers: number;
}

/**
 * How far a set is from being mastered. Small sets need 90% of their items
 * mastered; large ones 90% of the items practised, with a minimum number practised.
 */
export function setMastery(members: ReadonlySet<string>, states: Iterable<CardState>): SetMastery {
	let practised = 0;
	let mastered = 0;
	let activeMs = 0;
	let answers = 0;
	for (const state of states) {
		if (state.seen === 0 || !members.has(state.itemId)) continue;
		practised += 1;
		if (isMastered(state)) mastered += 1;
		activeMs += state.activeMs ?? 0;
		answers += state.seen;
	}
	const size = members.size;
	const sampled = size > MASTERY.sampleSize;
	const basis = sampled ? Math.max(practised, MASTERY.sampleSize) : size;
	const needed = Math.ceil(basis * MASTERY.setShare);
	return { size, practised, mastered, needed, done: size > 0 && mastered >= needed, activeMs, answers };
}
