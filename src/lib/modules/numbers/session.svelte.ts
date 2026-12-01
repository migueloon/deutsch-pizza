import { parseNumber, parseSpoken, toGerman, toGermanYear } from '#lib/german/numbers.ts';
import { Practice, type Subject } from '#lib/practice/practice.svelte.ts';
import type { ProgressStore } from '#lib/storage/progress-store.ts';
import { NUMBERS_MODULE, NUMBER_SETS, getSet, numberConcepts, sanitizeEnabledSets } from './sets';

export type { Phase } from '#lib/practice/practice.svelte.ts';

const subject: Subject = {
	module: NUMBERS_MODULE,
	sets: NUMBER_SETS,
	sanitizeSets: sanitizeEnabledSets,
	concepts: numberConcepts,
	judge(itemId, text, spoken) {
		const value = spoken ? parseSpoken(text) : parseNumber(text);
		// Typed text is always an attempt; speech without a number is noise.
		if (value === null) return spoken ? 'noise' : 'wrong';
		return value === Number(itemId) ? 'correct' : 'wrong';
	},
	answerLength: (itemId) => toGerman(Number(itemId)).length
};

/** Practising numbers: an item is a number, answered with its German name. */
export class NumbersPractice extends Practice {
	readonly current = $derived(this.item === null ? null : Number(this.item));
	/** The German word for the current number. */
	readonly word = $derived(this.current === null ? '' : toGerman(this.current));
	/** How the current number is read as a year, when the Years drill is on and that differs. */
	readonly yearWord = $derived.by(() => {
		const n = this.current;
		if (n === null || !this.enabledSets.includes('years') || !getSet('years')?.contains(n)) return '';
		const asYear = toGermanYear(n);
		return asYear === this.word ? '' : asYear;
	});

	constructor(store: ProgressStore) {
		super(store, subject);
	}
}
