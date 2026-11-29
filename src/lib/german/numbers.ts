/** German cardinal numbers 0–9999: spelling, and matching of typed or spoken answers. */

export const MAX_NUMBER = 9999;

const ONES = [
	'null',
	'eins',
	'zwei',
	'drei',
	'vier',
	'fünf',
	'sechs',
	'sieben',
	'acht',
	'neun',
	'zehn',
	'elf',
	'zwölf',
	'dreizehn',
	'vierzehn',
	'fünfzehn',
	'sechzehn',
	'siebzehn',
	'achtzehn',
	'neunzehn'
];

const TENS = [
	'',
	'',
	'zwanzig',
	'dreißig',
	'vierzig',
	'fünfzig',
	'sechzig',
	'siebzig',
	'achtzig',
	'neunzig'
];

/** "ein" when used as a prefix (einhundert, einundzwanzig), otherwise the plain word. */
function prefix(n: number): string {
	return n === 1 ? 'ein' : ONES[n];
}

/** 1–99. A trailing 1 is always "eins" (hunderteins), never "ein". */
function below100(n: number): string {
	if (n < 20) return ONES[n];
	const ones = n % 10;
	const tens = TENS[Math.floor(n / 10)];
	return ones === 0 ? tens : `${prefix(ones)}und${tens}`;
}

function assertInRange(n: number): void {
	if (!Number.isInteger(n) || n < 0 || n > MAX_NUMBER) {
		throw new RangeError(`Number out of range (0–${MAX_NUMBER}): ${n}`);
	}
}

/** Canonical German spelling, e.g. 21 → "einundzwanzig", 101 → "einhunderteins". */
export function toGerman(n: number): string {
	assertInRange(n);
	if (n === 0) return ONES[0];
	const thousands = Math.floor(n / 1000);
	const hundreds = Math.floor((n % 1000) / 100);
	const rest = n % 100;
	let out = '';
	if (thousands > 0) out += `${prefix(thousands)}tausend`;
	if (hundreds > 0) out += `${prefix(hundreds)}hundert`;
	if (rest > 0) out += below100(rest);
	return out;
}

/**
 * How a year is read aloud: 1100–1999 count in hundreds ("neunzehnhundertvierundachtzig").
 * Other years are read like ordinary numbers ("zweitausendvierundzwanzig").
 */
export function toGermanYear(year: number): string {
	assertInRange(year);
	if (year < 1100 || year > 1999) return toGerman(year);
	const rest = year % 100;
	return `${ONES[Math.floor(year / 100)]}hundert${rest > 0 ? below100(rest) : ''}`;
}

/**
 * Reduces an answer to a comparable form: lowercase, no spaces or punctuation,
 * ß → ss and umlauts → ae/oe/ue, so "Dreißig", "dreissig" and "drei ßig" are equal.
 */
export function normalize(text: string): string {
	return text
		.normalize('NFC')
		.toLowerCase()
		.replaceAll('ß', 'ss')
		.replaceAll('ä', 'ae')
		.replaceAll('ö', 'oe')
		.replaceAll('ü', 'ue')
		.replace(/[^a-z0-9]/g, '');
}

/** Every spelling accepted for n (not normalized). The canonical one comes first. */
export function acceptedSpellings(n: number): string[] {
	assertInRange(n);
	if (n === 0) return [ONES[0]];
	const thousands = Math.floor(n / 1000);
	const hundreds = Math.floor((n % 1000) / 100);
	const rest = n % 100;

	// "eintausend" or "tausend", "einhundert" or "hundert".
	const thousandParts =
		thousands === 0 ? [''] : thousands === 1 ? ['eintausend', 'tausend'] : [`${ONES[thousands]}tausend`];
	const hundredParts =
		hundreds === 0 ? [''] : hundreds === 1 ? ['einhundert', 'hundert'] : [`${ONES[hundreds]}hundert`];
	// Optional "und" before the last part: "hundertundeins", "tausendundeins".
	const restParts = rest === 0 ? [''] : [below100(rest), `und${below100(rest)}`];

	const out = new Set<string>([toGerman(n)]);
	for (const t of thousandParts) {
		for (const h of hundredParts) {
			for (const r of restParts) {
				if (r.startsWith('und') && t === '' && h === '') continue;
				out.add(t + h + r);
			}
		}
	}
	// Year-style reading: 1100–1999 as "elfhundert…", "neunzehnhundert…".
	if (n >= 1100 && n <= 1999) {
		const head = `${ONES[Math.floor(n / 100)]}hundert`;
		for (const r of restParts) out.add(head + r);
	}
	return [...out];
}

let lookup: Map<string, number> | null = null;

function getLookup(): Map<string, number> {
	if (lookup) return lookup;
	lookup = new Map();
	for (let n = 0; n <= MAX_NUMBER; n++) {
		for (const spelling of acceptedSpellings(n)) lookup.set(normalize(spelling), n);
	}
	return lookup;
}

/** Forms speech recognition produces that are not correct written answers. */
const SPOKEN_ALIASES: Record<string, number> = { ein: 1, eine: 1, zwo: 2 };

function parseToken(token: string, spoken: boolean): number | null {
	const norm = normalize(token);
	if (norm === '') return null;
	if (/^\d+$/.test(norm)) {
		const value = Number(norm);
		return value <= MAX_NUMBER ? value : null;
	}
	const found = getLookup().get(norm);
	if (found !== undefined) return found;
	if (spoken && norm in SPOKEN_ALIASES) return SPOKEN_ALIASES[norm];
	return null;
}

/** The number a typed answer stands for (digits or German words), or null. */
export function parseNumber(input: string): number | null {
	return parseToken(input, false);
}

/**
 * The number a speech transcript stands for, or null if it holds none.
 * Recognisers return digits ("17", "1.234") or words, sometimes with filler
 * around them ("äh siebzehn"), so the whole phrase is tried first, then its words.
 */
export function parseSpoken(transcript: string): number | null {
	const whole = parseToken(transcript, true);
	if (whole !== null) return whole;
	const words = transcript.trim().split(/\s+/);
	for (let i = words.length - 1; i >= 0; i--) {
		const value = parseToken(words[i], true);
		if (value !== null) return value;
	}
	return null;
}

/** True if a typed answer is n. */
export function matches(n: number, input: string): boolean {
	return parseNumber(input) === n;
}
