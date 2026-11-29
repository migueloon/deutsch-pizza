import { describe, expect, it } from 'vitest';
import {
	dayPartFits,
	dayPartOf,
	matchesTime,
	parseTime,
	timeFromId,
	timeId,
	toGermanTime,
	type ClockTime
} from './time';

const at = (hour: number, minute: number): ClockTime => ({ hour, minute });

/** Whether `text` is accepted as an answer for the time. */
function accepts(time: ClockTime, text: string, digits = false): boolean {
	const spoken = parseTime(text, { digits });
	return spoken !== null && matchesTime(time, spoken);
}

describe('timeId', () => {
	it('round-trips', () => {
		expect(timeId(at(4, 5))).toBe('04:05');
		expect(timeFromId('16:45')).toEqual(at(16, 45));
	});
});

describe('toGermanTime', () => {
	it.each([
		[19, 0, 'sieben Uhr', 'neunzehn Uhr'],
		[1, 0, 'ein Uhr', 'ein Uhr'],
		[13, 0, 'ein Uhr', 'dreizehn Uhr'],
		[0, 0, 'zwölf Uhr', 'null Uhr'],
		[12, 30, 'halb eins', 'zwölf Uhr dreißig'],
		[16, 45, 'Viertel vor fünf', 'sechzehn Uhr fünfundvierzig'],
		[23, 15, 'Viertel nach elf', 'dreiundzwanzig Uhr fünfzehn'],
		[3, 12, 'zwölf nach drei', 'drei Uhr zwölf'],
		[8, 3, 'drei nach acht', 'acht Uhr drei'],
		[4, 55, 'fünf vor fünf', 'vier Uhr fünfundfünfzig'],
		[4, 25, 'fünf vor halb fünf', 'vier Uhr fünfundzwanzig'],
		[4, 35, 'fünf nach halb fünf', 'vier Uhr fünfunddreißig'],
		[12, 50, 'zehn vor eins', 'zwölf Uhr fünfzig'],
		[1, 5, 'fünf nach eins', 'ein Uhr fünf']
	])('%i:%i → %s / %s', (hour, minute, everyday, official) => {
		expect(toGermanTime(at(hour, minute))).toMatchObject({ everyday, official });
	});

	it('names the day part as the course does', () => {
		expect(dayPartOf(6)).toBe('morgens');
		expect(dayPartOf(4)).toBe('morgens');
		expect(dayPartOf(9)).toBe('vormittags');
		expect(dayPartOf(12)).toBe('mittags');
		expect(dayPartOf(16)).toBe('nachmittags');
		expect(dayPartOf(19)).toBe('abends');
		expect(dayPartOf(23)).toBe('nachts');
		expect(dayPartOf(3)).toBe('nachts');
	});
});

describe('answers from the worksheet', () => {
	it.each([
		[4, 55, 'Es ist fünf vor fünf morgens.'],
		[12, 30, 'Es ist halb eins mittags.'],
		[16, 45, 'Es ist Viertel vor fünf nachmittags.'],
		[3, 12, 'Es ist zwölf nach drei nachts.'],
		[8, 3, 'Es ist drei nach acht morgens.'],
		[23, 15, 'Es ist Viertel nach elf nachts.'],
		[19, 0, 'Es ist sieben Uhr abends.'],
		[6, 0, 'Es ist sechs Uhr morgens.'],
		[9, 0, 'Es ist neun Uhr vormittags.'],
		[12, 0, 'Es ist zwölf Uhr mittags.'],
		[16, 0, 'Es ist vier Uhr nachmittags.'],
		[16, 0, 'Es ist sechzehn Uhr.'],
		[23, 0, 'Es ist elf Uhr nachts.'],
		[23, 0, 'Es ist dreiundzwanzig Uhr.']
	])('%i:%i accepts "%s"', (hour, minute, text) => {
		expect(accepts(at(hour, minute), text)).toBe(true);
	});
});

describe('accepted phrasings', () => {
	it('everyday forms fit both halves of the day', () => {
		expect(accepts(at(4, 45), 'Viertel vor fünf')).toBe(true);
		expect(accepts(at(16, 45), 'viertel vor fünf')).toBe(true);
		expect(accepts(at(0, 30), 'halb eins')).toBe(true);
		expect(accepts(at(19, 0), 'sieben')).toBe(true);
		expect(accepts(at(15, 5), 'fünf Minuten nach drei')).toBe(true);
	});

	it('official forms name one hour only', () => {
		expect(accepts(at(16, 45), 'sechzehn Uhr fünfundvierzig')).toBe(true);
		expect(accepts(at(4, 45), 'sechzehn Uhr fünfundvierzig')).toBe(false);
		expect(accepts(at(16, 45), 'vier Uhr fünfundvierzig')).toBe(true);
		expect(accepts(at(0, 30), 'null Uhr dreißig')).toBe(true);
		expect(accepts(at(12, 30), 'null Uhr dreißig')).toBe(false);
		expect(accepts(at(0, 0), 'vierundzwanzig Uhr')).toBe(true);
	});

	it('around the half hour', () => {
		expect(accepts(at(4, 25), 'fünf vor halb fünf')).toBe(true);
		expect(accepts(at(16, 35), 'fünf nach halb fünf')).toBe(true);
		expect(accepts(at(4, 20), 'zehn vor halb fünf')).toBe(true);
		expect(accepts(at(4, 20), 'zwanzig nach vier')).toBe(true);
		expect(accepts(at(4, 40), 'zwanzig vor fünf')).toBe(true);
	});

	it('regional quarters', () => {
		expect(accepts(at(4, 15), 'viertel fünf')).toBe(true);
		expect(accepts(at(16, 45), 'drei viertel fünf')).toBe(true);
		expect(accepts(at(4, 45), 'dreiviertel fünf')).toBe(true);
		expect(accepts(at(5, 15), 'viertel fünf')).toBe(false);
	});

	it('spelling variants of the number words', () => {
		expect(accepts(at(4, 55), 'fuenf vor fuenf')).toBe(true);
		expect(accepts(at(12, 30), 'zwoelf uhr dreissig')).toBe(true);
	});
});

describe('day parts', () => {
	it('are optional but must fit when given', () => {
		expect(accepts(at(16, 45), 'Viertel vor fünf')).toBe(true);
		expect(accepts(at(16, 45), 'Viertel vor fünf nachmittags')).toBe(true);
		expect(accepts(at(16, 45), 'Viertel vor fünf morgens')).toBe(false);
		expect(accepts(at(4, 45), 'Viertel vor fünf nachmittags')).toBe(false);
		expect(accepts(at(19, 0), 'neunzehn Uhr morgens')).toBe(false);
	});

	it('overlap where usage does', () => {
		expect(dayPartFits('morgens', 9)).toBe(true);
		expect(dayPartFits('vormittags', 9)).toBe(true);
		expect(dayPartFits('nachts', 23)).toBe(true);
		expect(dayPartFits('nachts', 2)).toBe(true);
		expect(dayPartFits('nachts', 12)).toBe(false);
		expect(dayPartFits('abends', 22)).toBe(true);
	});
});

describe('wrong and unusable answers', () => {
	it('rejects another time', () => {
		expect(accepts(at(16, 45), 'Viertel nach fünf')).toBe(false);
		expect(accepts(at(16, 45), 'Viertel vor vier')).toBe(false);
		expect(accepts(at(4, 30), 'halb vier')).toBe(false);
		expect(accepts(at(4, 30), 'halb fünf')).toBe(true);
	});

	it('does not understand what is not a time', () => {
		for (const text of ['', 'guten Morgen', 'Viertel vor', 'halb', 'Viertel vor dreizehn', 'vor fünf']) {
			expect(parseTime(text, { digits: true }), `"${text}"`).toBeNull();
		}
	});

	it('refuses digits when typed, accepts them when spoken', () => {
		expect(accepts(at(16, 45), '16:45')).toBe(false);
		expect(accepts(at(16, 45), 'Viertel vor 5')).toBe(false);
		expect(accepts(at(16, 45), '16:45', true)).toBe(true);
		expect(accepts(at(16, 45), '16:45 Uhr', true)).toBe(true);
		expect(accepts(at(16, 45), '16 Uhr 45', true)).toBe(true);
		expect(accepts(at(16, 45), 'Viertel vor 5', true)).toBe(true);
		expect(accepts(at(4, 55), 'es ist 5 vor 5 morgens', true)).toBe(true);
		expect(accepts(at(0, 30), 'halb 1', true)).toBe(true);
		expect(accepts(at(4, 45), '3/4 5', true)).toBe(true);
		expect(accepts(at(4, 55), '4:55 Uhr', true)).toBe(true);
		expect(accepts(at(16, 55), '4:55', true)).toBe(true);
		expect(accepts(at(4, 55), '16:55', true)).toBe(false);
	});
});

describe('every minute of the day', () => {
	it('is accepted in the forms it is written out in, and no other time is', () => {
		for (let hour = 0; hour < 24; hour++) {
			for (let minute = 0; minute < 60; minute++) {
				const time = at(hour, minute);
				const { everyday, official, dayPart } = toGermanTime(time);
				const label = timeId(time);
				expect(accepts(time, everyday), `${label} ${everyday}`).toBe(true);
				expect(accepts(time, official), `${label} ${official}`).toBe(true);
				expect(accepts(time, `Es ist ${everyday} ${dayPart}.`), `${label} ${dayPart}`).toBe(true);
				// Not accepted one minute or one hour later.
				expect(accepts(at(hour, (minute + 1) % 60), everyday), `${label}+1min`).toBe(false);
				expect(accepts(at((hour + 1) % 24, minute), everyday), `${label}+1h`).toBe(false);
			}
		}
	});
});
