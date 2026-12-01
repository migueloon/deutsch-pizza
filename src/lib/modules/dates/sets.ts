import { MONTHS, daysInMonth, ordinal, weekdayOf, type GermanDate } from '#lib/german/dates.ts';
import type { PracticeSet } from '#lib/practice/practice.svelte.ts';

export const DATES_MODULE = 'dates';

/** The weekday sets take their weekdays from this year. */
const WEEKDAY_YEAR = 2027;

/** Every day of the year as [day, month]; 29 February only where a year is not involved. */
function daysOfYear(leapDay: boolean): [number, number][] {
	const out: [number, number][] = [];
	for (let month = 1; month <= 12; month++) {
		for (let day = 1; day <= daysInMonth(month); day++) {
			if (month === 2 && day === 29 && !leapDay) continue;
			out.push([day, month]);
		}
	}
	return out;
}

/** A year that goes with a date, the same every time, spread over 1950–2030. */
function yearFor(day: number, month: number): number {
	return 1950 + ((day * 31 + month * 17) % 81);
}

/**
 * Item ids: "o:5" an ordinal, "d:3.10" day and month, "w:3.10" the same with
 * its weekday, "y:3.10.1990" with a year.
 */
export function dateFromId(id: string): GermanDate {
	const [kind, value] = id.split(':');
	const [day, month, year] = value.split('.').map(Number);
	if (kind === 'o') return { day };
	if (kind === 'w') return { day, month, weekday: weekdayOf(day, month, WEEKDAY_YEAR) };
	if (kind === 'y') return { day, month, year };
	return { day, month };
}

export const DATE_SETS: PracticeSet[] = [
	{
		id: 'ordinals',
		label: 'Ordinals 1.–31.',
		description: 'der erste, der zweite …',
		kind: 'range',
		items: () => Array.from({ length: 31 }, (_, index) => `o:${index + 1}`)
	},
	{
		id: 'day-month',
		label: 'Day and month',
		description: 'der dritte Oktober …',
		kind: 'range',
		items: () => daysOfYear(true).map(([day, month]) => `d:${day}.${month}`)
	},
	{
		id: 'weekday',
		label: 'With the weekday',
		description: 'Mittwoch, der dritte Oktober …',
		kind: 'range',
		items: () => daysOfYear(false).map(([day, month]) => `w:${day}.${month}`)
	},
	{
		id: 'year',
		label: 'With the year',
		description: '… neunzehnhundertneunzig',
		kind: 'range',
		items: () => daysOfYear(false).map(([day, month]) => `y:${day}.${month}.${yearFor(day, month)}`)
	}
];

export const DEFAULT_ENABLED_SETS = ['ordinals'];

export function sanitizeEnabledSets(ids: readonly string[] | undefined): string[] {
	const valid = DATE_SETS.filter((set) => ids?.includes(set.id)).map((set) => set.id);
	return valid.length > 0 ? valid : [...DEFAULT_ENABLED_SETS];
}

/** A date is about its ordinal and, if it has one, its month. */
export function dateConcepts(itemId: string): string[] {
	const { day, month } = dateFromId(itemId);
	return month === undefined ? [`ordinal:${day}`] : [`ordinal:${day}`, `month:${month}`];
}

export function describeDateConcept(kind: string, value: string): string | null {
	const n = Number(value);
	if (kind === 'ordinal' && n >= 1 && n <= 31) return `${n}. · der ${ordinal(n)}`;
	if (kind === 'month' && n >= 1 && n <= 12) return MONTHS[n - 1];
	return null;
}
