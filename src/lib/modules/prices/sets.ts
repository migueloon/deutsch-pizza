import { UNITS, type Measure, type Unit } from '#lib/german/prices.ts';
import type { PracticeSet } from '#lib/practice/practice.svelte.ts';

export const PRICES_MODULE = 'prices';

/** Item ids: "p:350" a price in cents, "m:2.5:kg" a measure. */
export type Amount = { kind: 'price'; cents: number } | ({ kind: 'measure' } & Measure);

export function amountFromId(id: string): Amount {
	const [kind, value, unit] = id.split(':');
	return kind === 'p'
		? { kind: 'price', cents: Number(value) }
		: { kind: 'measure', value: Number(value), unit: unit as Unit };
}

const range = (from: number, to: number, step = 1) =>
	Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => from + index * step);

const prices = (cents: number[]) => cents.map((value) => `p:${value}`);
const measures = (unit: Unit, values: number[]) => values.map((value) => `m:${value}:${unit}`);

/** Cent amounts as they turn up on price tags. */
const TAG_CENTS = [5, 10, 20, 25, 30, 40, 49, 50, 60, 70, 75, 80, 90, 95, 99];

function set(id: string, label: string, description: string, items: string[]): PracticeSet {
	return { id, label, description, kind: 'range', items: () => [...items] };
}

export const PRICE_SETS: PracticeSet[] = [
	set('euros', 'Whole euros', 'ein Euro, zwanzig Euro …', prices(range(1, 100).map((euros) => euros * 100))),
	set('cents', 'Cents', 'fünfzig Cent …', prices(range(5, 95, 5))),
	set(
		'mixed',
		'Euros and cents',
		'drei Euro fünfzig …',
		prices(range(1, 20).flatMap((euros) => TAG_CENTS.map((cents) => euros * 100 + cents)))
	),
	set(
		'large',
		'Larger amounts',
		'einhundertneunundvierzig Euro …',
		prices([120, 149, 199, 250, 299, 350, 499, 599, 750, 899, 999].flatMap((euros) => [0, 50, 99].map((cents) => euros * 100 + cents)))
	),
	set('weights', 'Weights', 'fünfhundert Gramm, ein Kilo …', [
		...measures('g', [50, 100, 125, 150, 200, 250, 300, 400, 500, 750]),
		...measures('kg', [0.5, 1, 1.5, 2, 2.5, 3, 5, 10])
	]),
	set('volumes', 'Volumes', 'ein halber Liter …', [
		...measures('ml', [100, 200, 250, 330, 500, 750]),
		...measures('l', [0.5, 1, 1.5, 2, 3, 5])
	]),
	set('lengths', 'Lengths', 'zehn Kilometer …', [
		...measures('cm', [5, 10, 30, 50, 80]),
		...measures('m', [1, 1.5, 2, 5, 10, 100]),
		...measures('km', [1, 2, 2.5, 5, 10, 100])
	])
];

export const DEFAULT_ENABLED_SETS = ['euros', 'cents'];

export function sanitizeEnabledSets(ids: readonly string[] | undefined): string[] {
	const valid = PRICE_SETS.filter((item) => ids?.includes(item.id)).map((item) => item.id);
	return valid.length > 0 ? valid : [...DEFAULT_ENABLED_SETS];
}

/** A price is about its numbers; a measure about its number and its unit. */
export function amountConcepts(itemId: string): string[] {
	const amount = amountFromId(itemId);
	if (amount.kind === 'price') {
		const parts = [Math.floor(amount.cents / 100), amount.cents % 100].filter((part) => part > 0);
		return parts.map((part) => `number:${part}`);
	}
	const number = Number.isInteger(amount.value) ? [`number:${amount.value}`] : [];
	return [...number, `unit:${amount.unit}`];
}

export function describeUnitConcept(kind: string, value: string): string | null {
	return kind === 'unit' && value in UNITS ? `${value} · ${UNITS[value as Unit].names[0]}` : null;
}
