/** German dates: ordinals, how a date is read aloud, and understanding typed or spoken dates. */
import { normalize, parseNumber, toGerman, toGermanYear } from './numbers.ts';

export const MONTHS = [
	'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
	'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
];
/** Monday first, as in German calendars. */
export const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const WEEKDAYS_SHORT = ['Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.', 'So.'];
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export interface GermanDate {
	day: number;
	/** 1–12. Absent for a bare ordinal ("der 5."). */
	month?: number;
	year?: number;
	/** 0 = Monday … 6 = Sunday. */
	weekday?: number;
}

const IRREGULAR: Record<number, string> = { 1: 'erst', 3: 'dritt', 7: 'siebt', 8: 'acht' };

/** The ordinal without its ending: "erst", "zweit", "zwanzigst". 1–99. */
export function ordinalStem(n: number): string {
	if (!Number.isInteger(n) || n < 1 || n > 99) throw new RangeError(`No ordinal for ${n}`);
	return IRREGULAR[n] ?? `${toGerman(n)}${n < 20 ? 't' : 'st'}`;
}

/** "der dritte" → ordinal(3, 'e'); "am dritten" → ordinal(3, 'en'). */
export function ordinal(n: number, ending: 'e' | 'en' | 'er' = 'e'): string {
	return ordinalStem(n) + ending;
}

export function daysInMonth(month: number): number {
	return DAYS_IN_MONTH[month - 1];
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayOf(day: number, month: number, year: number): number {
	return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
}

/** As written: "5.", "3.10.", "3.10.1990", "Mi., 3.10.". */
export function writeDate({ day, month, year, weekday }: GermanDate): string {
	const date = month === undefined ? `${day}.` : `${day}.${month}.${year ?? ''}`;
	return weekday === undefined ? date : `${WEEKDAYS_SHORT[weekday]}, ${date}`;
}

export interface DateReading {
	/** "der dritte Oktober": the answer to "Der Wievielte ist heute?". */
	nominative: string;
	/** "am dritten Oktober": the answer to "Wann?". */
	dative: string;
	/** With the month as a number: "der dritte Zehnte". Empty for a bare ordinal. */
	numeric: string;
}

/** How a date is read aloud. */
export function toGermanDate({ day, month, year, weekday }: GermanDate): DateReading {
	const yearPart = year === undefined ? '' : ` ${toGermanYear(year)}`;
	const monthPart = month === undefined ? '' : ` ${MONTHS[month - 1]}`;
	const dayName = weekday === undefined ? '' : WEEKDAYS[weekday];
	return {
		nominative: `${dayName ? `${dayName}, ` : ''}der ${ordinal(day)}${monthPart}${yearPart}`,
		dative: `am ${dayName ? `${dayName}, dem ` : ''}${ordinal(day, 'en')}${monthPart}${yearPart}`,
		numeric: month === undefined ? '' : `der ${ordinal(day)} ${capitalise(ordinal(month))}${yearPart}`
	};
}

function capitalise(word: string): string {
	return word.charAt(0).toUpperCase() + word.slice(1);
}

let ordinalLookup: Map<string, number> | null = null;

/** Every spelling of the ordinals 1–31, with any adjective ending. */
function ordinals(): Map<string, number> {
	if (ordinalLookup) return ordinalLookup;
	ordinalLookup = new Map();
	for (let n = 1; n <= 31; n++) {
		for (const ending of ['e', 'en', 'er', 'es', 'em']) {
			ordinalLookup.set(normalize(ordinalStem(n) + ending), n);
		}
	}
	return ordinalLookup;
}

const MONTH_LOOKUP = new Map(MONTHS.map((name, index) => [normalize(name), index + 1]));
const WEEKDAY_LOOKUP = new Map(WEEKDAYS.map((name, index) => [normalize(name), index]));
WEEKDAY_LOOKUP.set('sonnabend', 5);
/** Words around a date that carry no information. */
const FILLER = new Set(['der', 'den', 'dem', 'am', 'im', 'jahr', 'heute', 'ist', 'es', 'wir', 'haben', 'und', 'war']);

/**
 * The date an answer stands for, or null if it holds none. Typed answers must
 * be in words; with `digits`, the forms speech recognition writes ("3. Oktober",
 * "3.10.1990") are read too.
 */
export function parseDate(text: string, { digits }: { digits: boolean }): GermanDate | null {
	const date: Partial<GermanDate> = {};
	let rest = text.toLowerCase();

	if (digits) {
		// "3.10.1990", "3.10."
		rest = rest.replace(/(\d{1,2})\.\s?(\d{1,2})\.(?:\s?(\d{4}))?/, (_all, day, month, year) => {
			date.day = Number(day);
			date.month = Number(month);
			if (year) date.year = Number(year);
			return ' ';
		});
		// "3." or "3" before a month name
		rest = rest.replace(/(\d{1,2})\.?(?=\s|$)(?!\d)/, (all, day) => {
			if (date.day !== undefined) return all;
			date.day = Number(day);
			return ' ';
		});
		rest = rest.replace(/\b(\d{4})\b/, (all, year) => {
			if (date.year !== undefined) return all;
			date.year = Number(year);
			return ' ';
		});
	}

	const yearWords: string[] = [];
	for (const raw of rest.split(/[\s,.]+/)) {
		const word = normalize(raw);
		if (word === '' || FILLER.has(word)) continue;
		const ordinalValue = ordinals().get(word);
		if (WEEKDAY_LOOKUP.has(word) && date.weekday === undefined) date.weekday = WEEKDAY_LOOKUP.get(word);
		else if (MONTH_LOOKUP.has(word) && date.month === undefined) date.month = MONTH_LOOKUP.get(word);
		else if (ordinalValue !== undefined && date.day === undefined) date.day = ordinalValue;
		// A second ordinal is the month: "der dritte Zehnte".
		else if (ordinalValue !== undefined && date.month === undefined && ordinalValue <= 12) date.month = ordinalValue;
		else yearWords.push(word);
	}
	if (yearWords.length > 0) {
		const year = parseNumber(yearWords.join(''));
		// Anything left that is not a year means this was not a date.
		if (year === null || date.year !== undefined) return null;
		date.year = year;
	}
	if (date.day === undefined || date.day < 1 || date.day > 31) return null;
	if (date.month !== undefined && (date.month < 1 || date.month > 12)) return null;
	return date as GermanDate;
}

/**
 * True if an answer names the target date. Everything the target shows must be
 * said; nothing said may contradict it.
 */
export function matchesDate(target: GermanDate, said: GermanDate): boolean {
	return (
		said.day === target.day &&
		said.month === target.month &&
		said.year === target.year &&
		(target.weekday === undefined ? said.weekday === undefined : said.weekday === target.weekday)
	);
}
