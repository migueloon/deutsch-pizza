import { describe, expect, it } from 'vitest';
import { MENU, type Category } from './menu';
import {
	findOptions,
	normalize,
	parsePayment,
	parseRequest,
	parseSeveral,
	parseSize,
	parseWhere,
	parseYesNo
} from './understand';

describe('menu', () => {
	it.each(Object.keys(MENU) as Category[])('every %s is found by each of its names, and only it', (category) => {
		const seen = new Map<string, string>();
		for (const item of MENU[category]) {
			for (const name of [item.de, ...item.aliases]) {
				const key = normalize(name);
				expect(seen.get(key) ?? item.id, `"${name}" names two options`).toBe(item.id);
				seen.set(key, item.id);
				expect(findOptions(`Ich hätte gern ${name}, bitte.`, MENU[category]).ids, name).toEqual([item.id]);
			}
		}
	});
});

describe('findOptions', () => {
	it('prefers the longer name and uses each word once', () => {
		expect(findOptions('Honey Mustard und Senf', MENU.sauce).ids).toEqual(['honey-mustard', 'mustard']);
		expect(findOptions('Honey Mustard', MENU.sauce).ids).toEqual(['honey-mustard']);
		expect(findOptions('Gewürzgurken, keine Gurken', MENU.veggie).ids).toEqual(['pickle', 'cucumber']);
		expect(findOptions('Cola Zero', MENU.drink).ids).toEqual(['cola-zero']);
	});

	it('keeps the order said, ignores case, accents and umlaut spellings', () => {
		expect(findOptions('TOMATEN, salat und Jalapeños', MENU.veggie).ids).toEqual(['tomato', 'lettuce', 'jalapeno']);
		expect(findOptions('Scheibenkaese', MENU.cheese).ids).toEqual(['sliced']);
		expect(findOptions('Weißbrot', MENU.bread).ids).toEqual(['italian']);
		expect(findOptions('Weissbrot', MENU.bread).ids).toEqual(['italian']);
	});

	it('returns what is left over', () => {
		expect(findOptions('Ein Italian BMT auf Vollkorn', MENU.sub)).toEqual({ ids: ['bmt'], rest: 'ein auf vollkorn' });
	});

	it('finds nothing in unrelated text', () => {
		expect(findOptions('Guten Tag', MENU.bread).ids).toEqual([]);
	});
});

describe('parseSeveral', () => {
	const veggies = MENU.veggie;
	const all = veggies.map((item) => item.id);
	const without = (...ids: string[]) => all.filter((id) => !ids.includes(id));

	it('a list', () => {
		expect(parseSeveral('Salat, Tomaten und Gurken, bitte', veggies)).toEqual(['lettuce', 'tomato', 'cucumber']);
		expect(parseSeveral('nur Salat', veggies)).toEqual(['lettuce']);
	});

	it('everything', () => {
		expect(parseSeveral('Alles, bitte', veggies)).toEqual(all);
		expect(parseSeveral('einmal alles', veggies)).toEqual(all);
	});

	it('everything except', () => {
		expect(parseSeveral('Alles außer Zwiebeln', veggies)).toEqual(without('onion'));
		expect(parseSeveral('Alles ohne Oliven und Jalapeños', veggies)).toEqual(without('olive', 'jalapeno'));
		expect(parseSeveral('ohne Zwiebeln', veggies)).toEqual(without('onion'));
		expect(parseSeveral('Alles, aber keine Gewürzgurken', veggies)).toEqual(without('pickle'));
		expect(parseSeveral('alles bis auf Mais', veggies)).toEqual(without('corn'));
	});

	it('a list with an exclusion', () => {
		expect(parseSeveral('Salat und Tomaten, keine Gurken', veggies)).toEqual(['lettuce', 'tomato']);
	});

	it('nothing', () => {
		expect(parseSeveral('nichts', veggies)).toEqual([]);
		expect(parseSeveral('kein Gemüse', veggies)).toEqual([]);
		expect(parseSeveral('keine Soße, danke', MENU.sauce)).toEqual([]);
		expect(parseSeveral('ohne', MENU.sauce)).toEqual([]);
	});

	it('is not understood when it names nothing', () => {
		expect(parseSeveral('ähm', veggies)).toBeNull();
		expect(parseSeveral('', veggies)).toBeNull();
	});

	it('two sauces', () => {
		expect(parseSeveral('Honey Mustard und ein bisschen Chipotle', MENU.sauce)).toEqual(['honey-mustard', 'chipotle']);
	});
});

describe('parseYesNo', () => {
	it.each(['Ja', 'Ja, gerne', 'Ja bitte', 'Gerne', 'Klar', 'Okay', 'Auf jeden Fall', 'Kein Problem', 'Ja, danke'])('"%s" is yes', (text) => {
		expect(parseYesNo(text)).toBe(true);
	});

	it.each(['Nein', 'Nein, danke', 'Nee', 'Lieber nicht', 'Danke', 'Nein danke, das ist alles'])('"%s" is no', (text) => {
		expect(parseYesNo(text)).toBe(false);
	});

	it('takes question-specific words', () => {
		const toast = { yes: ['getoastet', 'toasten', 'warm'], no: ['nicht getoastet', 'ungetoastet', 'kalt'] };
		expect(parseYesNo('getoastet', toast)).toBe(true);
		expect(parseYesNo('nicht getoastet', toast)).toBe(false);
		expect(parseYesNo('kalt, bitte', toast)).toBe(false);
	});

	it('is not understood otherwise', () => {
		expect(parseYesNo('Vollkorn')).toBeNull();
		expect(parseYesNo('')).toBeNull();
	});
});

describe('size, where, payment', () => {
	it('size', () => {
		for (const text of ['Footlong', '30 Zentimeter', 'dreißig Zentimeter', 'das große', 'ein ganzes']) expect(parseSize(text), text).toBe('30');
		for (const text of ['15 Zentimeter', 'fünfzehn', 'das kleine', 'ein halbes']) expect(parseSize(text), text).toBe('15');
		expect(parseSize('Vollkorn')).toBeNull();
	});

	it('where', () => {
		expect(parseWhere('Zum Mitnehmen, bitte')).toBe('togo');
		expect(parseWhere('to go')).toBe('togo');
		expect(parseWhere('Zum hier Essen')).toBe('here');
		expect(parseWhere('hier')).toBe('here');
		expect(parseWhere('Cola')).toBeNull();
	});

	it('payment', () => {
		expect(parsePayment('Mit Karte, bitte')).toBe('card');
		expect(parsePayment('mit EC-Karte')).toBe('card');
		expect(parsePayment('Bar')).toBe('cash');
		expect(parsePayment('ja')).toBeNull();
	});
});

describe('parseRequest', () => {
	it('recognises asking for a repeat and asking what there is', () => {
		expect(parseRequest('Wie bitte?')).toBe('repeat');
		expect(parseRequest('Noch einmal, bitte')).toBe('repeat');
		expect(parseRequest('Was gibt es?')).toBe('options');
		expect(parseRequest('Welche Soßen haben Sie?')).toBe('options');
		expect(parseRequest('Was für Brot gibt es?')).toBe('options');
		expect(parseRequest('Was haben Sie?')).toBe('options');
		expect(parseRequest('Vollkorn')).toBeNull();
	});
});
