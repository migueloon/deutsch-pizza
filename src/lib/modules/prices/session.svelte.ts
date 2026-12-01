import {
	parseMeasure,
	parsePrice,
	toGermanMeasure,
	toGermanPrice,
	writeMeasure,
	writePrice
} from '#lib/german/prices.ts';
import { Practice, type Subject } from '#lib/practice/practice.svelte.ts';
import { SRS } from '#lib/srs/config.ts';
import type { ProgressStore } from '#lib/storage/progress-store.ts';
import {
	PRICES_MODULE,
	PRICE_SETS,
	amountConcepts,
	amountFromId,
	sanitizeEnabledSets
} from './sets.ts';

/** An amount as it is written: "3,50 €", "2,5 kg". */
export function writeAmount(itemId: string): string {
	const amount = amountFromId(itemId);
	return amount.kind === 'price' ? writePrice(amount.cents) : writeMeasure(amount);
}

/** An amount as it is said: "drei Euro fünfzig", "zweieinhalb Kilo". */
export function sayAmount(itemId: string): string {
	const amount = amountFromId(itemId);
	return amount.kind === 'price' ? toGermanPrice(amount.cents) : toGermanMeasure(amount);
}

const subject: Subject = {
	module: PRICES_MODULE,
	sets: PRICE_SETS,
	sanitizeSets: sanitizeEnabledSets,
	concepts: amountConcepts,
	judge(itemId, text, spoken) {
		const amount = amountFromId(itemId);
		// Typed answers must be in words; the recogniser writes digits by itself.
		if (amount.kind === 'price') {
			const cents = parsePrice(text, { digits: spoken });
			if (cents === null) return spoken ? 'noise' : 'wrong';
			return cents === amount.cents ? 'correct' : 'wrong';
		}
		const measure = parseMeasure(text, { digits: spoken });
		if (measure === null) return spoken ? 'noise' : 'wrong';
		return measure.value === amount.value && measure.unit === amount.unit ? 'correct' : 'wrong';
	},
	answerLength: (itemId) => sayAmount(itemId).length,
	thresholds: SRS.time,
	// "drei Euro" may still become "drei Euro fünfzig".
	settleMs: 900
};

/** Practising prices and measures: an item is an amount in digits, said in German. */
export class PricesPractice extends Practice {
	readonly amount = $derived(this.item === null ? null : amountFromId(this.item));
	readonly written = $derived(this.item === null ? '' : writeAmount(this.item));
	readonly german = $derived(this.item === null ? '' : sayAmount(this.item));

	constructor(store: ProgressStore) {
		super(store, subject);
	}
}
