export const NUMBERS_MODULE = 'numbers';

export interface NumberSet {
	id: string;
	label: string;
	/** A few example words. Keep it short: it is shown on one line. */
	description: string;
	/**
	 * range: consecutive numbers; the ranges do not overlap each other.
	 * drill: a focused selection that overlaps the ranges.
	 */
	kind: 'range' | 'drill';
	contains(n: number): boolean;
	numbers(): number[];
}

function range(from: number, to: number, step = 1): number[] {
	const out: number[] = [];
	for (let n = from; n <= to; n += step) out.push(n);
	return out;
}

function rangeSet(id: string, from: number, to: number, description: string): NumberSet {
	return {
		id,
		label: `${from}–${to}`,
		description,
		kind: 'range',
		contains: (n) => n >= from && n <= to,
		numbers: () => range(from, to)
	};
}

function drill(id: string, label: string, description: string, numbers: number[]): NumberSet {
	const members = new Set(numbers);
	return {
		id,
		label,
		description,
		kind: 'drill',
		contains: (n) => members.has(n),
		numbers: () => [...numbers]
	};
}

/** "-zehn" against "-zig": 13/30, 14/40 … 19/90. */
const CONFUSED = range(13, 19).flatMap((teen) => [teen, (teen - 10) * 10]);

export const NUMBER_SETS: NumberSet[] = [
	rangeSet('0-10', 0, 10, 'null, eins, zwei …'),
	rangeSet('11-20', 11, 20, 'elf, zwölf, dreizehn …'),
	rangeSet('21-99', 21, 99, 'einundzwanzig …'),
	rangeSet('100-999', 100, 999, 'einhunderteins …'),
	rangeSet('1000-9999', 1000, 9999, 'eintausendeins …'),
	drill('tens', 'Only tens', 'zehn, zwanzig, dreißig …', range(10, 100, 10)),
	drill('confused', 'Easily confused', 'dreizehn / dreißig …', CONFUSED),
	drill('hundreds', 'Only hundreds', 'einhundert, zweihundert …', range(100, 900, 100)),
	drill('years', 'Years', 'neunzehnhundertneunzig …', range(1900, 2030))
];

export const RANGE_SETS = NUMBER_SETS.filter((set) => set.kind === 'range');
export const DRILL_SETS = NUMBER_SETS.filter((set) => set.kind === 'drill');

export const DEFAULT_ENABLED_SETS = ['0-10', '11-20'];

/** Sets that were split up; saved settings naming the old id get the new ones. */
const REPLACED_SETS: Record<string, string[]> = { '0-20': ['0-10', '11-20'] };

export function getSet(id: string): NumberSet | undefined {
	return NUMBER_SETS.find((set) => set.id === id);
}

/** Keeps only known set ids; falls back to the default if none remain. */
export function sanitizeEnabledSets(ids: readonly string[] | undefined): string[] {
	const wanted = (ids ?? []).flatMap((id) => REPLACED_SETS[id] ?? [id]);
	const valid = NUMBER_SETS.filter((set) => wanted.includes(set.id)).map((set) => set.id);
	return valid.length > 0 ? valid : [...DEFAULT_ENABLED_SETS];
}
