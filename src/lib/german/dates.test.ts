import { describe, expect, it } from 'vitest';
import {
	matchesDate,
	ordinal,
	ordinalStem,
	parseDate,
	toGermanDate,
	weekdayOf,
	writeDate
} from './dates.ts';

describe('ordinals', () => {
	it('builds the stem, with the four irregular ones', () => {
		expect(ordinalStem(1)).toBe('erst');
		expect(ordinalStem(2)).toBe('zweit');
		expect(ordinalStem(3)).toBe('dritt');
		expect(ordinalStem(7)).toBe('siebt');
		expect(ordinalStem(8)).toBe('acht');
		expect(ordinalStem(19)).toBe('neunzehnt');
		expect(ordinalStem(20)).toBe('zwanzigst');
		expect(ordinalStem(31)).toBe('einunddreißigst');
	});

	it('adds the ending', () => {
		expect(ordinal(1)).toBe('erste');
		expect(ordinal(3, 'en')).toBe('dritten');
		expect(ordinal(8)).toBe('achte');
	});
});

describe('toGermanDate', () => {
	it('reads a day and month', () => {
		expect(toGermanDate({ day: 3, month: 10 })).toEqual({
			nominative: 'der dritte Oktober',
			dative: 'am dritten Oktober',
			numeric: 'der dritte Zehnte'
		});
	});

	it('reads a bare ordinal', () => {
		expect(toGermanDate({ day: 21 })).toEqual({
			nominative: 'der einundzwanzigste',
			dative: 'am einundzwanzigsten',
			numeric: ''
		});
	});

	it('reads the year the way years are said', () => {
		expect(toGermanDate({ day: 3, month: 10, year: 1990 }).nominative).toBe(
			'der dritte Oktober neunzehnhundertneunzig'
		);
		expect(toGermanDate({ day: 1, month: 1, year: 2024 }).dative).toBe(
			'am ersten Januar zweitausendvierundzwanzig'
		);
	});

	it('puts the weekday first', () => {
		const reading = toGermanDate({ day: 7, month: 3, weekday: 2 });
		expect(reading.nominative).toBe('Mittwoch, der siebte März');
		expect(reading.dative).toBe('am Mittwoch, dem siebten März');
	});

	it('writes dates as digits', () => {
		expect(writeDate({ day: 5 })).toBe('5.');
		expect(writeDate({ day: 3, month: 10 })).toBe('3.10.');
		expect(writeDate({ day: 3, month: 10, year: 1990 })).toBe('3.10.1990');
		expect(writeDate({ day: 3, month: 10, weekday: 2 })).toBe('Mi., 3.10.');
	});

	it('knows the weekday of a date', () => {
		expect(weekdayOf(3, 10, 1990)).toBe(2);
		expect(weekdayOf(1, 12, 2026)).toBe(1);
	});
});

describe('parseDate', () => {
	const typed = (text: string) => parseDate(text, { digits: false });
	const spoken = (text: string) => parseDate(text, { digits: true });

	it('reads what toGermanDate writes', () => {
		for (const date of [
			{ day: 3, month: 10 },
			{ day: 21 },
			{ day: 31, month: 12, year: 1999 },
			{ day: 1, month: 1, year: 2024 },
			{ day: 7, month: 3, weekday: 2 }
		]) {
			const reading = toGermanDate(date);
			expect(typed(reading.nominative), reading.nominative).toEqual(date);
			expect(typed(reading.dative), reading.dative).toEqual(date);
			if (reading.numeric) expect(typed(reading.numeric), reading.numeric).toEqual({ ...date, weekday: undefined });
		}
	});

	it('accepts other usual forms', () => {
		expect(typed('den dritten Oktober')).toEqual({ day: 3, month: 10 });
		expect(typed('dritter Oktober')).toEqual({ day: 3, month: 10 });
		expect(typed('Heute ist der dritte Oktober')).toEqual({ day: 3, month: 10 });
		expect(typed('am dritten zehnten')).toEqual({ day: 3, month: 10 });
		expect(typed('der erste maerz')).toEqual({ day: 1, month: 3 });
		expect(typed('Sonnabend, der zweite Mai')).toEqual({ day: 2, month: 5, weekday: 5 });
	});

	it('reads digits from speech recognition only', () => {
		expect(spoken('der 3. Oktober')).toEqual({ day: 3, month: 10 });
		expect(spoken('3.10.')).toEqual({ day: 3, month: 10 });
		expect(spoken('am 3.10.1990')).toEqual({ day: 3, month: 10, year: 1990 });
		expect(spoken('3. Oktober 1990')).toEqual({ day: 3, month: 10, year: 1990 });
		expect(spoken('Mittwoch der 7. März')).toEqual({ day: 7, month: 3, weekday: 2 });
		expect(spoken('der 5.')).toEqual({ day: 5 });
		expect(typed('der 3. Oktober')).toBeNull();
	});

	it('rejects what is not a date', () => {
		expect(typed('')).toBeNull();
		expect(typed('Oktober')).toBeNull();
		expect(typed('der dritte Oktober bitte')).toBeNull();
		expect(typed('drei Oktober')).toBeNull();
		expect(spoken('hallo')).toBeNull();
	});
});

describe('matchesDate', () => {
	it('needs everything shown, and nothing contradicting', () => {
		const target = { day: 3, month: 10 };
		expect(matchesDate(target, { day: 3, month: 10 })).toBe(true);
		expect(matchesDate(target, { day: 3 })).toBe(false);
		expect(matchesDate(target, { day: 3, month: 10, year: 1990 })).toBe(false);
		expect(matchesDate(target, { day: 3, month: 10, weekday: 1 })).toBe(false);
		expect(matchesDate({ ...target, weekday: 2 }, { day: 3, month: 10 })).toBe(false);
		expect(matchesDate({ ...target, weekday: 2 }, { day: 3, month: 10, weekday: 2 })).toBe(true);
	});
});
