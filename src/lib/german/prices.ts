/** German prices and measures: how they are said, and understanding typed or spoken ones. */
import { normalize, parseNumber, toGerman } from './numbers.ts';

/** A number before a unit: "ein Euro", never "eins Euro". */
function count(n: number): string {
	return n === 1 ? 'ein' : toGerman(n);
}

/** A number from words; "ein", "eine" and "einen" count as one before a unit. */
function wordsToNumber(words: string): number | null {
	const flat = normalize(words);
	if (flat === '') return null;
	if (['ein', 'eine', 'einen', 'einem'].includes(flat)) return 1;
	return parseNumber(flat);
}

/** "3,50 €". */
export function writePrice(cents: number): string {
	return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')} €`;
}

/** As said at the till: "drei Euro fünfzig", "ein Euro", "fünfzig Cent". */
export function toGermanPrice(cents: number): string {
	const euros = Math.floor(cents / 100);
	const rest = cents % 100;
	if (euros === 0) return `${count(rest)} Cent`;
	return rest === 0 ? `${count(euros)} Euro` : `${count(euros)} Euro ${toGerman(rest)}`;
}

/**
 * The price an answer stands for, in cents, or null. Accepts "drei Euro fünfzig",
 * "drei Euro und fünfzig Cent", "drei fünfzig" and "fünfzig Cent"; with `digits`
 * also what speech recognition writes: "3,50 €", "3 Euro 50", "50 Cent".
 */
export function parsePrice(text: string, { digits }: { digits: boolean }): number | null {
	let rest = text.toLowerCase().replaceAll('€', ' euro ').replace(/[!?]/g, ' ').trim();
	if (digits) {
		const decimal = rest.match(/(\d+)[.,](\d{2})(?!\d)/);
		if (decimal) return Number(decimal[1]) * 100 + Number(decimal[2]);
		// Digits become words' equals below: "3 euro 50", "50 cent".
		rest = rest.replace(/\d+/g, (number) => (Number(number) <= 9999 ? toGerman(Number(number)) : number));
	} else if (/\d/.test(rest)) {
		return null;
	}
	rest = rest.replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
	if (rest === '') return null;

	const euroAt = rest.search(/\beuros?\b/);
	if (euroAt !== -1) {
		const euros = wordsToNumber(rest.slice(0, euroAt));
		const after = rest.slice(euroAt).replace(/^euros?/, '').replace(/\bund\b/, '').replace(/\bcents?\b/, '').trim();
		if (euros === null) return null;
		if (after === '') return euros * 100;
		const cents = wordsToNumber(after);
		return cents === null || cents > 99 ? null : euros * 100 + cents;
	}
	if (/\bcents?$/.test(rest)) {
		const cents = wordsToNumber(rest.replace(/\bcents?$/, ''));
		return cents === null || cents > 99 ? null : cents;
	}
	// "drei fünfzig": euros, then cents.
	const words = rest.split(' ');
	if (words.length === 2) {
		const euros = wordsToNumber(words[0]);
		const cents = wordsToNumber(words[1]);
		if (euros !== null && cents !== null && cents >= 10 && cents <= 99) return euros * 100 + cents;
	}
	return null;
}

export type Unit = 'g' | 'kg' | 'ml' | 'l' | 'cm' | 'm' | 'km';

interface UnitFacts {
	/** The usual name first. */
	names: string[];
	/** Ending of "ein halb…" before the name: "ein halbes Kilo", "ein halber Liter". */
	half: 'es' | 'er';
}

export const UNITS: Record<Unit, UnitFacts> = {
	g: { names: ['Gramm'], half: 'es' },
	kg: { names: ['Kilo', 'Kilogramm'], half: 'es' },
	ml: { names: ['Milliliter'], half: 'er' },
	l: { names: ['Liter'], half: 'er' },
	cm: { names: ['Zentimeter'], half: 'er' },
	m: { names: ['Meter'], half: 'er' },
	km: { names: ['Kilometer'], half: 'er' }
};

export interface Measure {
	/** A whole number or a number ending in .5. */
	value: number;
	unit: Unit;
}

/** "2,5 kg". */
export function writeMeasure({ value, unit }: Measure): string {
	return `${String(value).replace('.', ',')} ${unit}`;
}

/** The ways an amount is said, the usual one first. */
function amountWords(value: number, half: 'es' | 'er'): string[] {
	const whole = Math.floor(value);
	if (Number.isInteger(value)) return [count(value)];
	const comma = `${toGerman(whole)} Komma fünf`;
	if (whole === 0) return [`ein halb${half}`, comma];
	if (whole === 1) return ['anderthalb', 'eineinhalb', comma];
	return [`${toGerman(whole)}einhalb`, comma];
}

/** As said: "zweieinhalb Kilo", "ein halber Liter", "fünfhundert Gramm". */
export function toGermanMeasure({ value, unit }: Measure): string {
	return `${amountWords(value, UNITS[unit].half)[0]} ${UNITS[unit].names[0]}`;
}

const UNIT_LOOKUP = new Map<string, Unit>(
	(Object.keys(UNITS) as Unit[]).flatMap((unit) =>
		UNITS[unit].names.map((name): [string, Unit] => [normalize(name), unit])
	)
);

/**
 * The measure an answer stands for, or null. With `digits`, also what speech
 * recognition writes: "500 g", "2,5 kg", "1,5 Liter".
 */
export function parseMeasure(text: string, { digits }: { digits: boolean }): Measure | null {
	const clean = text.toLowerCase().replace(/[!?]/g, ' ').trim();
	if (digits) {
		const written = clean.match(/(\d+(?:[.,]\d+)?)\s*([a-zäöü]+)\.?$/);
		if (written) {
			const unit = (written[2] in UNITS ? written[2] : UNIT_LOOKUP.get(normalize(written[2]))) as Unit | undefined;
			const value = Number(written[1].replace(',', '.'));
			if (unit && Number.isFinite(value)) return { value, unit };
		}
	}
	if (/\d/.test(clean)) return null;
	const words = clean.replace(/[.,]/g, ' ').split(/\s+/).filter(Boolean);
	const unit = UNIT_LOOKUP.get(normalize(words.at(-1) ?? ''));
	if (!unit || words.length < 2) return null;
	const amount = words.slice(0, -1).join(' ');
	const value = parseAmount(amount);
	return value === null ? null : { value, unit };
}

function parseAmount(words: string): number | null {
	const flat = normalize(words);
	// "ein halbes", "einen halben", "ein halber"
	if (/^(ein|einen|einem)?halb(es|er|en|e)?$/.test(flat)) return 0.5;
	if (flat === 'anderthalb' || flat === 'eineinhalb') return 1.5;
	const half = flat.match(/^(.+)einhalb$/);
	if (half) {
		const whole = parseNumber(half[1]);
		return whole === null ? null : whole + 0.5;
	}
	const comma = flat.match(/^(.+)komma(.+)$/);
	if (comma) {
		const whole = wordsToNumber(comma[1]);
		const decimal = parseNumber(comma[2]);
		return whole === null || decimal === null || decimal > 9 ? null : whole + decimal / 10;
	}
	return wordsToNumber(flat);
}
