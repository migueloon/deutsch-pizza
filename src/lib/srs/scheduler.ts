import { SRS } from './config';
import type { AnswerMode, CardState, Grade } from './types';

export type Random = () => number;

/** Thinking time: response time minus what it takes to say or type an answer of this length. */
export function thinkTime(responseMs: number, mode: AnswerMode, answerLength: number): number {
	const allowance =
		mode === 'voice'
			? SRS.voiceBaseMs + SRS.voicePerCharMs * answerLength
			: mode === 'typed'
				? SRS.typedBaseMs + SRS.typedPerCharMs * answerLength
				: 0;
	return Math.max(0, Math.round(responseMs - allowance));
}

/** Thinking time (ms) below which an answer is "fast", and below which it is "ok". */
export interface Thresholds {
	fastBelowMs: number;
	okBelowMs: number;
}

export function gradeAnswer(correct: boolean, thinkMs: number, thresholds: Thresholds = SRS): Grade {
	if (!correct) return 'wrong';
	if (thinkMs < thresholds.fastBelowMs) return 'fast';
	if (thinkMs < thresholds.okBelowMs) return 'ok';
	return 'slow';
}

export function newCardState(module: string, itemId: string, now: Date): CardState {
	return {
		module,
		itemId,
		strength: 0,
		avgThinkMs: null,
		seen: 0,
		correct: 0,
		wrong: 0,
		lastSeenAt: null,
		updatedAt: now.toISOString(),
		activeMs: 0,
		masteredAt: null,
		activeMsAtMastery: null,
		seenAtMastery: null,
		nudgedAt: null
	};
}

/** Returns the card's state after an answer; the input is not modified. */
export function applyGrade(state: CardState, grade: Grade, thinkMs: number, now: Date): CardState {
	let strength = state.strength;
	if (grade === 'fast') strength += 1;
	else if (grade === 'ok') strength += strength < 3 ? 1 : 0;
	else if (grade === 'slow') strength -= 1;
	else strength -= 3;
	strength = Math.min(SRS.maxStrength, Math.max(0, strength));

	const isCorrect = grade !== 'wrong';
	const avgThinkMs = !isCorrect
		? state.avgThinkMs
		: state.avgThinkMs === null
			? thinkMs
			: Math.round(state.avgThinkMs * (1 - SRS.avgWeight) + thinkMs * SRS.avgWeight);

	const iso = now.toISOString();
	return {
		...state,
		strength,
		avgThinkMs,
		seen: state.seen + 1,
		correct: state.correct + (isCorrect ? 1 : 0),
		wrong: state.wrong + (isCorrect ? 0 : 1),
		lastSeenAt: iso,
		updatedAt: iso
	};
}

function shuffle<T>(items: T[], random: Random): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/**
 * Decides which item comes next within one practice session.
 *
 * Time is counted in cards answered ("steps"). Every item in play has a step at
 * which it is due again; slow and wrong answers make that soon, fast ones late.
 * Items never seen before wait in per-group pools and are introduced one at a
 * time, only when nothing in play is due — so the learner is never flooded.
 */
export class Session {
	private step = 0;
	private readonly due = new Map<string, number>();
	private readonly pools: string[][];
	private last: string | null = null;
	private readonly random: Random;

	/**
	 * @param groups item ids per enabled set; new items are drawn evenly across groups
	 * @param states saved progress, keyed by item id
	 */
	constructor(
		groups: string[][],
		states: ReadonlyMap<string, CardState>,
		random: Random = Math.random,
		/**
		 * How familiar an unseen item already is from elsewhere, higher = more.
		 * Familiar items are introduced first; equal ones in random order.
		 */
		familiarity?: (itemId: string) => number
	) {
		this.random = random;
		const placed = new Set<string>();
		this.pools = [];
		for (const group of groups) {
			const unseen: string[] = [];
			for (const id of group) {
				if (placed.has(id)) continue;
				placed.add(id);
				const state = states.get(id);
				if (state && state.seen > 0) {
					// Weakest first, the weakest due at once; the fraction breaks ties randomly.
					this.due.set(id, state.strength * SRS.startGapPerStrength - random() * 0.9);
				} else {
					unseen.push(id);
				}
			}
			if (unseen.length === 0) continue;
			const pool = shuffle(unseen, random);
			// Items are taken from the end of the pool, so the most familiar go last.
			if (familiarity) {
				const known = new Map(pool.map((id) => [id, familiarity(id)]));
				pool.sort((a, b) => known.get(a)! - known.get(b)!);
			}
			this.pools.push(pool);
		}
	}

	/** Number of items in play or still waiting to be introduced. */
	get size(): number {
		return this.due.size + this.pools.reduce((sum, pool) => sum + pool.length, 0);
	}

	/** Picks the next item, or null if there are none. Never repeats the previous one if avoidable. */
	next(): string | null {
		let pick = this.earliest((dueStep) => dueStep <= this.step);
		if (pick === null) pick = this.introduce();
		if (pick === null) pick = this.earliest(() => true);
		if (pick === null) pick = this.last;
		this.last = pick;
		return pick;
	}

	/** Adds an item to those waiting to be introduced, unless it is already known here. */
	offer(itemId: string): void {
		if (this.due.has(itemId) || this.pools.some((pool) => pool.includes(itemId))) return;
		this.pools.push([itemId]);
	}

	/** Records the grade for an item and schedules its return. */
	answer(itemId: string, grade: Grade, strength: number): void {
		this.step += 1;
		this.due.set(itemId, this.step + this.gap(grade, strength));
	}

	private gap(grade: Grade, strength: number): number {
		const jitter = (max: number) => Math.floor(this.random() * max);
		switch (grade) {
			case 'wrong':
				return SRS.gapWrong + jitter(SRS.gapWrongJitter);
			case 'slow':
				return SRS.gapSlow + jitter(SRS.gapSlowJitter);
			case 'ok':
				return SRS.gapOk + SRS.gapOkPerStrength * strength;
			case 'fast':
				return SRS.gapFast + SRS.gapFastPerStrength * strength;
		}
	}

	private earliest(eligible: (dueStep: number) => boolean): string | null {
		let best: string | null = null;
		let bestDue = Infinity;
		for (const [id, dueStep] of this.due) {
			if (id === this.last || !eligible(dueStep)) continue;
			if (dueStep < bestDue) {
				best = id;
				bestDue = dueStep;
			}
		}
		return best;
	}

	private introduce(): string | null {
		if (this.pools.length === 0) return null;
		const index = Math.floor(this.random() * this.pools.length);
		const pool = this.pools[index];
		const id = pool.pop()!;
		if (pool.length === 0) this.pools.splice(index, 1);
		// Due immediately until answered, so it is not skipped if the caller asks again.
		this.due.set(id, this.step);
		return id;
	}
}
