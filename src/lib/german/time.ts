/** Telling the time in German: writing a time out, and understanding an answer. */
import { parseNumber, toGerman } from './numbers';

export type DayPart = 'morgens' | 'vormittags' | 'mittags' | 'nachmittags' | 'abends' | 'nachts';

/** A time of day on the 24-hour clock. */
export interface ClockTime {
	hour: number;
	minute: number;
}

export function timeId({ hour, minute }: ClockTime): string {
	return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function timeFromId(id: string): ClockTime {
	const [hour, minute] = id.split(':').map(Number);
	return { hour, minute };
}

/** The day part usually said for an hour (4:55 is "morgens", 3:12 "nachts", as in the course). */
export function dayPartOf(hour: number): DayPart {
	if (hour >= 4 && hour <= 8) return 'morgens';
	if (hour >= 9 && hour <= 11) return 'vormittags';
	if (hour >= 12 && hour <= 13) return 'mittags';
	if (hour >= 14 && hour <= 17) return 'nachmittags';
	if (hour >= 18 && hour <= 21) return 'abends';
	return 'nachts';
}

/**
 * The hours for which each day part is accepted, first to last inclusive.
 * Usage varies between speakers, so the ranges are generous and overlap.
 */
const ACCEPTED_HOURS: Record<DayPart, [number, number]> = {
	morgens: [4, 11],
	vormittags: [8, 12],
	mittags: [11, 14],
	nachmittags: [12, 18],
	abends: [17, 23],
	nachts: [21, 5]
};

export function dayPartFits(dayPart: DayPart, hour: number): boolean {
	const [from, to] = ACCEPTED_HOURS[dayPart];
	return from <= to ? hour >= from && hour <= to : hour >= from || hour <= to;
}

/** The hour as said on the 12-hour dial: 16 → "vier", 0 → "zwölf". */
function dialHour(hour: number): string {
	return toGerman(hour % 12 || 12);
}

export interface GermanTime {
	/** Everyday form: "Viertel vor fünf". */
	everyday: string;
	/** Official 24-hour form: "sechzehn Uhr fünfundvierzig". */
	official: string;
	dayPart: DayPart;
}

/** Writes a time out the way it is usually said. */
export function toGermanTime({ hour, minute }: ClockTime): GermanTime {
	const here = dialHour(hour);
	const next = dialHour(hour + 1);
	let everyday: string;
	if (minute === 0) everyday = `${here === 'eins' ? 'ein' : here} Uhr`;
	else if (minute === 15) everyday = `Viertel nach ${here}`;
	else if (minute === 30) everyday = `halb ${next}`;
	else if (minute === 45) everyday = `Viertel vor ${next}`;
	else if (minute < 25) everyday = `${toGerman(minute)} nach ${here}`;
	else if (minute < 30) everyday = `${toGerman(30 - minute)} vor halb ${next}`;
	else if (minute <= 35) everyday = `${toGerman(minute - 30)} nach halb ${next}`;
	else everyday = `${toGerman(60 - minute)} vor ${next}`;

	const officialHour = hour === 1 ? 'ein' : toGerman(hour);
	const official = minute === 0 ? `${officialHour} Uhr` : `${officialHour} Uhr ${toGerman(minute)}`;
	return { everyday, official, dayPart: dayPartOf(hour) };
}

/** A time as understood from an answer. */
export interface SpokenTime {
	hour: number;
	minute: number;
	/**
	 * True if the hour can only mean that hour of the 24-hour clock ("sechzehn Uhr",
	 * "null Uhr"). Otherwise it is an hour on the dial: "vier" fits 4:00 and 16:00.
	 */
	exact: boolean;
	dayPart: DayPart | null;
}

const DAY_PARTS = new Set<string>(Object.keys(ACCEPTED_HOURS));
/** Words that may surround a time without changing it. */
const FILLER = new Set(['es', 'ist', 'um', 'jetzt', 'genau', 'minute', 'minuten']);
const SPOKEN_ONES: Record<string, number> = { ein: 1, eine: 1, zwo: 2 };

function toNumber(words: string[]): number | null {
	if (words.length === 0) return null;
	if (words.length === 1 && words[0] in SPOKEN_ONES) return SPOKEN_ONES[words[0]];
	return parseNumber(words.join(''));
}

/** An hour on the dial, 1–12. */
function toDialHour(words: string[]): number | null {
	const hour = toNumber(words);
	return hour !== null && hour >= 1 && hour <= 12 ? hour : null;
}

/**
 * Understands a time said or typed in German, in any of the usual forms:
 *
 *   sieben Uhr · sechzehn Uhr fünfundvierzig · 16:45 (official)
 *   zwölf nach drei · fünf vor fünf · Viertel nach elf · Viertel vor fünf · halb eins
 *   fünf vor halb fünf · fünf nach halb fünf (around the half hour)
 *   viertel fünf · drei viertel fünf (regional: a quarter / three quarters of the way to five)
 *
 * optionally with "es ist" and a day part ("nachmittags"). Returns null if the
 * text is not a time. With `digits: false`, text containing digits is refused:
 * a typed answer must be in words.
 */
export function parseTime(text: string, { digits }: { digits: boolean }): SpokenTime | null {
	if (!digits && /\d/.test(text)) return null;
	let source = text.normalize('NFC').toLowerCase();

	// Recognisers write fractions and clock times their own way.
	source = source.replace(/3\s*\/\s*4/g, ' dreiviertel ').replace(/1\s*\/\s*4/g, ' viertel ');
	let clock: ClockTime | null = null;
	source = source.replace(/(\d{1,2})\s*[:.]\s*(\d{2})(?!\d)/, (_, hour, minute) => {
		clock = { hour: Number(hour), minute: Number(minute) };
		return ' ';
	});

	let dayPart: DayPart | null = null;
	const words: string[] = [];
	for (const word of source.replace(/[^a-zäöüß0-9 ]/g, ' ').split(/\s+/)) {
		if (word === '' || FILLER.has(word)) continue;
		if (DAY_PARTS.has(word)) {
			if (dayPart !== null && dayPart !== word) return null;
			dayPart = word as DayPart;
		} else if (word === 'viertel' && words.at(-1) === 'drei') {
			words[words.length - 1] = 'dreiviertel';
		} else {
			words.push(word);
		}
	}

	const official = (hour: number, minute: number): SpokenTime | null => {
		if (hour === 24 && minute === 0) hour = 0;
		if (!Number.isInteger(hour) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
		return { hour, minute, exact: hour === 0 || hour >= 13, dayPart };
	};
	/** `dial` hours may be 0 ("halb eins" is half past twelve) or 12; minutes may not overflow. */
	const everyday = (dial: number, minute: number): SpokenTime => ({
		hour: ((dial % 12) + 12) % 12,
		minute,
		exact: false,
		dayPart
	});

	if (clock !== null) {
		const { hour, minute } = clock as ClockTime;
		return words.every((word) => word === 'uhr') ? official(hour, minute) : null;
	}

	const uhr = words.indexOf('uhr');
	if (uhr !== -1) {
		const hour = toNumber(words.slice(0, uhr));
		const minute = uhr === words.length - 1 ? 0 : toNumber(words.slice(uhr + 1));
		return hour === null || minute === null ? null : official(hour, minute);
	}

	const relation = words.findIndex((word) => word === 'vor' || word === 'nach');
	if (relation !== -1) {
		const before = words[relation] === 'vor';
		const left = words.slice(0, relation);
		const right = words.slice(relation + 1);
		if (right[0] === 'halb') {
			// "fünf vor halb fünf" = 4:25, "fünf nach halb fünf" = 4:35
			const hour = toDialHour(right.slice(1));
			const minutes = toNumber(left);
			if (hour === null || minutes === null || minutes < 1 || minutes > 14) return null;
			return everyday(hour - 1, before ? 30 - minutes : 30 + minutes);
		}
		const hour = toDialHour(right);
		const minutes = left.length === 1 && left[0] === 'viertel' ? 15 : toNumber(left);
		if (hour === null || minutes === null || minutes < 1 || minutes > 29) return null;
		return before ? everyday(hour - 1, 60 - minutes) : everyday(hour, minutes);
	}

	const lead: Record<string, number> = { halb: 30, viertel: 15, dreiviertel: 45 };
	if (words[0] in lead) {
		// All three count towards the coming hour: "halb fünf" = 4:30, "viertel fünf" = 4:15.
		const hour = toDialHour(words.slice(1));
		return hour === null ? null : everyday(hour - 1, lead[words[0]]);
	}

	// A bare hour: "sieben".
	const hour = toDialHour(words);
	return hour === null ? null : everyday(hour, 0);
}

/** Whether an understood answer is the given time. A day part, if said, must fit. */
export function matchesTime(target: ClockTime, spoken: SpokenTime): boolean {
	if (spoken.minute !== target.minute) return false;
	const hourFits = spoken.exact
		? spoken.hour === target.hour
		: spoken.hour % 12 === target.hour % 12;
	if (!hourFits) return false;
	return spoken.dayPart === null || dayPartFits(spoken.dayPart, target.hour);
}
