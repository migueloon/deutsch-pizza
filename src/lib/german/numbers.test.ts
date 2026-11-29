import { describe, expect, it } from 'vitest';
import {
	MAX_NUMBER,
	acceptedSpellings,
	matches,
	normalize,
	parseNumber,
	parseSpoken,
	toGerman,
	toGermanYear
} from './numbers';

describe('toGerman', () => {
	it.each([
		[0, 'null'],
		[1, 'eins'],
		[7, 'sieben'],
		[11, 'elf'],
		[12, 'zwölf'],
		[16, 'sechzehn'],
		[17, 'siebzehn'],
		[20, 'zwanzig'],
		[21, 'einundzwanzig'],
		[30, 'dreißig'],
		[66, 'sechsundsechzig'],
		[70, 'siebzig'],
		[99, 'neunundneunzig'],
		[100, 'einhundert'],
		[101, 'einhunderteins'],
		[345, 'dreihundertfünfundvierzig'],
		[1000, 'eintausend'],
		[1001, 'eintausendeins'],
		[1984, 'eintausendneunhundertvierundachtzig'],
		[9999, 'neuntausendneunhundertneunundneunzig']
	])('%i → %s', (n, word) => {
		expect(toGerman(n)).toBe(word);
	});

	it('rejects numbers out of range', () => {
		expect(() => toGerman(-1)).toThrow(RangeError);
		expect(() => toGerman(10000)).toThrow(RangeError);
		expect(() => toGerman(1.5)).toThrow(RangeError);
	});
});

describe('toGermanYear', () => {
	it('reads 1100–1999 in hundreds and other years as numbers', () => {
		expect(toGermanYear(1984)).toBe('neunzehnhundertvierundachtzig');
		expect(toGermanYear(1900)).toBe('neunzehnhundert');
		expect(toGermanYear(2024)).toBe('zweitausendvierundzwanzig');
		expect(toGermanYear(1066)).toBe('eintausendsechsundsechzig');
	});

	it('is accepted as an answer for that number', () => {
		for (let year = 1100; year <= 1999; year++) {
			expect(parseNumber(toGermanYear(year))).toBe(year);
		}
	});
});

describe('normalize', () => {
	it('treats ß, umlauts, case and spacing as equal', () => {
		expect(normalize(' Dreißig ')).toBe('dreissig');
		expect(normalize('dreissig')).toBe('dreissig');
		expect(normalize('ZWÖLF')).toBe('zwoelf');
		expect(normalize('fünf-und-zwanzig')).toBe('fuenfundzwanzig');
	});
});

describe('accepted spellings', () => {
	it('no spelling stands for two different numbers', () => {
		const seen = new Map<string, number>();
		for (let n = 0; n <= MAX_NUMBER; n++) {
			for (const spelling of acceptedSpellings(n)) {
				const key = normalize(spelling);
				expect(seen.get(key) ?? n, `"${spelling}"`).toBe(n);
				seen.set(key, n);
			}
		}
	});

	it('every number parses back from its canonical spelling', () => {
		for (let n = 0; n <= MAX_NUMBER; n++) {
			expect(parseNumber(toGerman(n))).toBe(n);
		}
	});
});

describe('matches (typed answers)', () => {
	it('accepts the word in any accepted form', () => {
		expect(matches(30, 'dreißig')).toBe(true);
		expect(matches(30, 'Dreissig')).toBe(true);
		expect(matches(12, 'zwoelf')).toBe(true);
		expect(matches(100, 'hundert')).toBe(true);
		expect(matches(100, 'einhundert')).toBe(true);
		expect(matches(1000, 'tausend')).toBe(true);
		expect(matches(101, 'hundertundeins')).toBe(true);
		expect(matches(1900, 'neunzehnhundert')).toBe(true);
	});

	it('accepts digits', () => {
		expect(matches(17, '17')).toBe(true);
	});

	it('rejects other numbers, misspellings and empty input', () => {
		expect(matches(17, 'sechzehn')).toBe(false);
		expect(matches(17, 'siebenzehn')).toBe(false);
		expect(matches(1, 'ein')).toBe(false);
		expect(matches(5, 'funf')).toBe(false);
		expect(matches(0, '')).toBe(false);
	});
});

describe('parseSpoken (speech transcripts)', () => {
	it('reads digits, including grouped thousands', () => {
		expect(parseSpoken('17')).toBe(17);
		expect(parseSpoken('1.234')).toBe(1234);
		expect(parseSpoken('17 Uhr')).toBe(17);
	});

	it('reads words, split or with filler', () => {
		expect(parseSpoken('Siebzehn.')).toBe(17);
		expect(parseSpoken('ein hundert drei')).toBe(103);
		expect(parseSpoken('äh siebzehn')).toBe(17);
	});

	it('accepts spoken-only forms', () => {
		expect(parseSpoken('ein')).toBe(1);
		expect(parseSpoken('zwo')).toBe(2);
	});

	it('returns null when there is no number', () => {
		expect(parseSpoken('guten Morgen')).toBeNull();
		expect(parseSpoken('')).toBeNull();
		expect(parseSpoken('123456')).toBeNull();
	});
});
