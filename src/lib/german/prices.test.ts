import { describe, expect, it } from 'vitest';
import {
	parseMeasure,
	parsePrice,
	toGermanMeasure,
	toGermanPrice,
	writeMeasure,
	writePrice
} from './prices.ts';

describe('prices', () => {
	it('says a price the way it is said at the till', () => {
		expect(toGermanPrice(350)).toBe('drei Euro fünfzig');
		expect(toGermanPrice(100)).toBe('ein Euro');
		expect(toGermanPrice(105)).toBe('ein Euro fünf');
		expect(toGermanPrice(2000)).toBe('zwanzig Euro');
		expect(toGermanPrice(50)).toBe('fünfzig Cent');
		expect(toGermanPrice(1)).toBe('ein Cent');
		expect(toGermanPrice(12999)).toBe('einhundertneunundzwanzig Euro neunundneunzig');
	});

	it('writes a price', () => {
		expect(writePrice(350)).toBe('3,50 €');
		expect(writePrice(5)).toBe('0,05 €');
		expect(writePrice(2000)).toBe('20,00 €');
	});

	const typed = (text: string) => parsePrice(text, { digits: false });
	const spoken = (text: string) => parsePrice(text, { digits: true });

	it('reads back every price it says', () => {
		for (const cents of [1, 5, 50, 99, 100, 101, 105, 350, 999, 1000, 1999, 2000, 12999, 99900]) {
			expect(typed(toGermanPrice(cents)), toGermanPrice(cents)).toBe(cents);
		}
	});

	it('accepts the other usual forms', () => {
		expect(typed('drei Euro und fünfzig Cent')).toBe(350);
		expect(typed('drei Euro fünfzig Cent')).toBe(350);
		expect(typed('drei fünfzig')).toBe(350);
		expect(typed('einen Euro')).toBe(100);
		expect(typed('Drei Euro Fünfzig.')).toBe(350);
		expect(typed('hundert Euro')).toBe(10000);
	});

	it('reads digits from speech recognition only', () => {
		expect(spoken('3,50 €')).toBe(350);
		expect(spoken('3,50 Euro')).toBe(350);
		expect(spoken('3 Euro 50')).toBe(350);
		expect(spoken('20 €')).toBe(2000);
		expect(spoken('50 Cent')).toBe(50);
		expect(spoken('das macht 3,50 €')).toBe(350);
		expect(typed('3,50 €')).toBeNull();
	});

	it('rejects what is not a price', () => {
		expect(typed('')).toBeNull();
		expect(typed('drei')).toBeNull();
		expect(typed('Euro')).toBeNull();
		expect(typed('drei Euro hundert')).toBeNull();
		expect(typed('drei fünf')).toBeNull();
		expect(typed('hallo du')).toBeNull();
	});
});

describe('measures', () => {
	it('says a measure', () => {
		expect(toGermanMeasure({ value: 500, unit: 'g' })).toBe('fünfhundert Gramm');
		expect(toGermanMeasure({ value: 1, unit: 'kg' })).toBe('ein Kilo');
		expect(toGermanMeasure({ value: 2.5, unit: 'kg' })).toBe('zweieinhalb Kilo');
		expect(toGermanMeasure({ value: 1.5, unit: 'l' })).toBe('anderthalb Liter');
		expect(toGermanMeasure({ value: 0.5, unit: 'l' })).toBe('ein halber Liter');
		expect(toGermanMeasure({ value: 0.5, unit: 'kg' })).toBe('ein halbes Kilo');
		expect(toGermanMeasure({ value: 10, unit: 'km' })).toBe('zehn Kilometer');
	});

	it('writes a measure', () => {
		expect(writeMeasure({ value: 2.5, unit: 'kg' })).toBe('2,5 kg');
		expect(writeMeasure({ value: 500, unit: 'g' })).toBe('500 g');
	});

	const typed = (text: string) => parseMeasure(text, { digits: false });
	const spoken = (text: string) => parseMeasure(text, { digits: true });

	it('reads back every measure it says', () => {
		for (const measure of [
			{ value: 500, unit: 'g' },
			{ value: 1, unit: 'kg' },
			{ value: 2.5, unit: 'kg' },
			{ value: 1.5, unit: 'l' },
			{ value: 0.5, unit: 'l' },
			{ value: 0.5, unit: 'kg' },
			{ value: 250, unit: 'ml' },
			{ value: 100, unit: 'km' }
		] as const) {
			expect(typed(toGermanMeasure(measure)), toGermanMeasure(measure)).toEqual(measure);
		}
	});

	it('accepts the other usual forms', () => {
		expect(typed('ein Kilogramm')).toEqual({ value: 1, unit: 'kg' });
		expect(typed('eineinhalb Liter')).toEqual({ value: 1.5, unit: 'l' });
		expect(typed('ein Komma fünf Liter')).toEqual({ value: 1.5, unit: 'l' });
		expect(typed('zwei Komma fünf Kilo')).toEqual({ value: 2.5, unit: 'kg' });
		expect(typed('einen halben Liter')).toEqual({ value: 0.5, unit: 'l' });
		expect(typed('null Komma fünf Liter')).toEqual({ value: 0.5, unit: 'l' });
		expect(typed('einen Meter')).toEqual({ value: 1, unit: 'm' });
	});

	it('reads digits from speech recognition only', () => {
		expect(spoken('500 g')).toEqual({ value: 500, unit: 'g' });
		expect(spoken('2,5 kg')).toEqual({ value: 2.5, unit: 'kg' });
		expect(spoken('1,5 Liter')).toEqual({ value: 1.5, unit: 'l' });
		expect(spoken('500 Gramm')).toEqual({ value: 500, unit: 'g' });
		expect(typed('500 g')).toBeNull();
	});

	it('rejects what is not a measure', () => {
		expect(typed('')).toBeNull();
		expect(typed('Kilo')).toBeNull();
		expect(typed('zwei')).toBeNull();
		expect(typed('zwei Äpfel')).toBeNull();
	});
});
