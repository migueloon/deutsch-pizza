import { matchesDate, parseDate, toGermanDate, writeDate } from '#lib/german/dates.ts';
import { Practice, type Subject } from '#lib/practice/practice.svelte.ts';
import { SRS } from '#lib/srs/config.ts';
import type { ProgressStore } from '#lib/storage/progress-store.ts';
import { DATES_MODULE, DATE_SETS, dateConcepts, dateFromId, sanitizeEnabledSets } from './sets.ts';

const subject: Subject = {
	module: DATES_MODULE,
	sets: DATE_SETS,
	sanitizeSets: sanitizeEnabledSets,
	concepts: dateConcepts,
	judge(itemId, text, spoken) {
		// Typed answers must be in words; the recogniser writes digits by itself.
		const said = parseDate(text, { digits: spoken });
		if (said === null) return spoken ? 'noise' : 'wrong';
		return matchesDate(dateFromId(itemId), said) ? 'correct' : 'wrong';
	},
	answerLength: (itemId) => toGermanDate(dateFromId(itemId)).nominative.length,
	// Working out an ordinal takes longer than reading a number.
	thresholds: SRS.time,
	// Dates are built up word by word, so wait before trusting an unfinished one.
	settleMs: 900
};

/** Practising dates: an item is a date written in digits, said in German. */
export class DatesPractice extends Practice {
	readonly date = $derived(this.item === null ? null : dateFromId(this.item));
	/** The date as written: "3.10.". */
	readonly written = $derived(this.date === null ? '' : writeDate(this.date));
	readonly german = $derived(this.date === null ? null : toGermanDate(this.date));

	constructor(store: ProgressStore) {
		super(store, subject);
	}
}
