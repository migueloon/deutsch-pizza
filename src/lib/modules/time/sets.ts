import { timeFromId, timeId } from '#lib/german/time.ts';
import type { PracticeSet } from '#lib/practice/practice.svelte.ts';

export const TIME_MODULE = 'time';

const FIVE_STEPS = [5, 10, 20, 25, 35, 40, 50, 55];
const NAMED_MINUTES = new Set([0, 15, 30, 45, ...FIVE_STEPS]);
const OTHER_MINUTES = Array.from({ length: 60 }, (_, m) => m).filter((m) => !NAMED_MINUTES.has(m));

/**
 * What a time is about: the way it is said, and for an odd minute also that
 * number ("zwölf nach drei" needs "zwölf").
 */
export function timeConcepts(itemId: string): string[] {
	const { minute } = timeFromId(itemId);
	if (minute === 0) return ['time:full'];
	if (minute === 30) return ['time:half'];
	if (minute === 15 || minute === 45) return ['time:quarter'];
	if (FIVE_STEPS.includes(minute)) return ['time:five'];
	return ['time:minute', `number:${minute}`];
}

/** Every hour of the day at each of the given minutes. */
function timeSet(id: string, label: string, description: string, minutes: number[]): PracticeSet {
	return {
		id,
		label,
		description,
		kind: 'range',
		items: () =>
			Array.from({ length: 24 }, (_, hour) =>
				minutes.map((minute) => timeId({ hour, minute }))
			).flat()
	};
}

/** The sets do not overlap: each time of day belongs to exactly one. */
export const TIME_SETS: PracticeSet[] = [
	timeSet('full', 'Full hours', 'sieben Uhr, neunzehn Uhr …', [0]),
	timeSet('half', 'Half hours', 'halb eins, halb fünf …', [30]),
	timeSet('quarters', 'Quarters', 'Viertel nach, Viertel vor …', [15, 45]),
	timeSet('five', 'Five-minute steps', 'fünf nach, zehn vor …', FIVE_STEPS),
	timeSet('any', 'Any minute', 'zwölf nach drei …', OTHER_MINUTES)
];

export const DEFAULT_ENABLED_SETS = ['full', 'half'];

/** Keeps only known set ids; falls back to the default if none remain. */
export function sanitizeEnabledSets(ids: readonly string[] | undefined): string[] {
	const valid = TIME_SETS.filter((set) => ids?.includes(set.id)).map((set) => set.id);
	return valid.length > 0 ? valid : [...DEFAULT_ENABLED_SETS];
}
