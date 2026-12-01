import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toGermanDate } from '#lib/german/dates.ts';
import { reviewables } from '#lib/content/review.ts';
import { MODULE_CONCEPTS, describeConcept } from '#lib/modules/subjects.ts';
import { LocalStorageProgressStore, type KeyValueStorage } from '#lib/storage/progress-store.ts';
import { DatesPractice } from './dates/session.svelte.ts';
import { DATE_SETS, dateFromId } from './dates/sets.ts';
import { PricesPractice, sayAmount, writeAmount } from './prices/session.svelte.ts';
import { PRICE_SETS } from './prices/sets.ts';
import { VocabularyPractice } from './vocabulary/session.svelte.ts';
import { VOCABULARY_SETS, WORDS, choicesFor, parseItem, wordsMeaning } from './vocabulary/sets.ts';
import { WORD_GROUPS } from './vocabulary/words.ts';

function memoryStore() {
	const data = new Map<string, string>();
	const storage: KeyValueStorage = {
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => void data.set(key, value)
	};
	return new LocalStorageProgressStore(storage);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Dates', () => {
	it('builds its items', () => {
		expect(dateFromId('o:5')).toEqual({ day: 5 });
		expect(dateFromId('d:3.10')).toEqual({ day: 3, month: 10 });
		expect(dateFromId('y:3.10.1990')).toEqual({ day: 3, month: 10, year: 1990 });
		expect(dateFromId('w:1.1')).toEqual({ day: 1, month: 1, weekday: 4 });
		const sizes = Object.fromEntries(DATE_SETS.map((set) => [set.id, set.items().length]));
		expect(sizes).toEqual({ ordinals: 31, 'day-month': 366, weekday: 365, year: 365 });
	});

	it('can say every item it asks, and understands its own answer', async () => {
		for (const set of DATE_SETS) {
			for (const id of set.items()) {
				const reading = toGermanDate(dateFromId(id));
				expect(reading.nominative, id).not.toContain('undefined');
			}
		}
		const practice = new DatesPractice(memoryStore());
		await practice.load();
		for (let i = 0; i < 40; i++) {
			expect(practice.date!.month).toBeUndefined();
			vi.advanceTimersByTime(500);
			expect(practice.submitTyped(i % 2 ? practice.german!.nominative : practice.german!.dative)).toBe(true);
			expect(practice.phase, practice.german!.nominative).toBe('correct');
			vi.advanceTimersByTime(1000);
		}
	});

	it('takes what the recogniser writes, and marks another date wrong', async () => {
		const practice = new DatesPractice(memoryStore());
		await practice.load();
		await practice.toggleSet('day-month', true);
		await practice.toggleSet('ordinals', false);
		const { day, month } = practice.date!;
		practice.handleSpeech([`der ${day}. ${month}.`, `${day}.${month}.`], true);
		expect(practice.phase).toBe('correct');
		vi.advanceTimersByTime(1000);
		const next = practice.date!;
		practice.handleSpeech([`${next.day === 1 ? 2 : 1}.${next.month}.`], true);
		expect(practice.phase).toBe('wrong');
	});
});

describe('Prices and measures', () => {
	it('can write and say every item, and understands its own answer', () => {
		const practice = new PricesPractice(memoryStore());
		for (const set of PRICE_SETS) {
			expect(set.items().length, set.id).toBeGreaterThan(10);
			for (const id of set.items()) {
				expect(writeAmount(id), id).toMatch(/^\d+(,\d+)? (€|g|kg|ml|l|cm|m|km)$/);
				expect(practice.subject.judge(id, sayAmount(id), false), `${id} ${sayAmount(id)}`).toBe('correct');
				expect(practice.subject.judge(id, writeAmount(id), true), `${id} ${writeAmount(id)}`).toBe('correct');
			}
		}
	});

	it('judges prices and measures apart', () => {
		const { judge } = new PricesPractice(memoryStore()).subject;
		expect(judge('p:350', 'drei Euro fünfzig', false)).toBe('correct');
		expect(judge('p:350', 'drei Euro', false)).toBe('wrong');
		expect(judge('p:350', 'äh', true)).toBe('noise');
		expect(judge('m:2.5:kg', 'zweieinhalb Kilo', false)).toBe('correct');
		expect(judge('m:2.5:kg', 'zweieinhalb Liter', false)).toBe('wrong');
		expect(judge('m:2.5:kg', 'zwei Kilo', true)).toBe('wrong');
	});
});

describe('Vocabulary', () => {
	it('has well-formed, unique words', () => {
		const entries = WORD_GROUPS.flatMap((group) => group.words);
		for (const entry of entries) expect(entry, entry).toMatch(/^[^|]+\|[^|]+$/);
		const german = entries.map((entry) => entry.split('|')[0]);
		expect(german.filter((word, index) => german.indexOf(word) !== index)).toEqual([]);
		expect(WORDS.size).toBeGreaterThan(650);
	});

	it('asks every word both ways', () => {
		const items = VOCABULARY_SETS.find((set) => set.id === 'farben')!.items();
		expect(items).toContain('r:rot');
		expect(items).toContain('p:rot');
		expect(parseItem('p:der Tisch')).toMatchObject({ direction: 'p', word: { bare: 'Tisch', noun: true } });
		expect(parseItem('r:die Schweiz')?.word.noun).toBe(false);
		expect(parseItem('x:rot')).toBeNull();
	});

	it('offers four different meanings, the right one among them', () => {
		for (const word of WORDS.values()) {
			const choices = choicesFor(word);
			expect(choices, word.id).toHaveLength(4);
			expect(new Set(choices).size, word.id).toBe(4);
			expect(choices, word.id).toContain(word.english);
		}
	});

	const { judge } = new VocabularyPractice(memoryStore()).subject;

	it('judges a chosen meaning', () => {
		expect(judge('r:gehen', 'to go', false)).toBe('correct');
		expect(judge('r:gehen', 'to come', false)).toBe('wrong');
		expect(judge('r:gehen', 'to go', true)).toBe('noise');
	});

	it('judges a German word, with or without its article, and synonyms', () => {
		expect(judge('p:der Tisch', 'der Tisch', false)).toBe('correct');
		expect(judge('p:der Tisch', 'tisch', false)).toBe('correct');
		expect(judge('p:der Tisch', 'die Tisch', false)).toBe('wrong');
		expect(judge('p:die Schweiz', 'Schweiz', false)).toBe('correct');
		expect(judge('p:grün', 'gruen', false)).toBe('correct');
		expect(wordsMeaning('to begin, to start').map((word) => word.german)).toEqual(['beginnen', 'anfangen']);
		expect(judge('p:beginnen', 'anfangen', false)).toBe('correct');
		expect(judge('p:das Geschäft', 'der Laden', false)).toBe('correct');
	});

	it('takes speech as an answer only when it is a word', () => {
		expect(judge('p:der Tisch', 'äh der Tisch', true)).toBe('correct');
		expect(judge('p:der Tisch', 'Stuhl', true)).toBe('wrong');
		expect(judge('p:der Tisch', 'ich weiß nicht', true)).toBe('noise');
	});

	it('asks for the German of a word only after its meaning was met', async () => {
		const store = memoryStore();
		const practice = new VocabularyPractice(store);
		await practice.load();
		const met = new Set<string>();
		let produced = 0;
		for (let i = 0; i < 200; i++) {
			const word = practice.word!;
			vi.advanceTimersByTime(500);
			if (practice.direction === 'r') {
				practice.choose(word.english);
				met.add(word.id);
			} else {
				expect(met.has(word.id), word.id).toBe(true);
				practice.submitTyped(word.german);
				produced += 1;
			}
			vi.advanceTimersByTime(1000);
		}
		expect(produced).toBeGreaterThan(20);

		// The next sitting knows which meanings were met.
		const again = new VocabularyPractice(store);
		await again.load();
		await again.setOption('recognise', false);
		expect(again.direction).toBe('p');
	});

	it('practises only the directions switched on', async () => {
		const practice = new VocabularyPractice(memoryStore());
		await practice.load();
		await practice.setOption('produce', false);
		for (let i = 0; i < 30; i++) {
			expect(practice.direction).toBe('r');
			expect(practice.choices).toContain(practice.word!.english);
			vi.advanceTimersByTime(500);
			practice.choose(practice.word!.english);
			expect(practice.phase).toBe('correct');
			vi.advanceTimersByTime(1000);
		}
		await practice.setOption('recognise', false);
		expect(practice.options.recognise).toBe(true);
		await practice.setOption('produce', true);
		await practice.setOption('recognise', false);
		expect(practice.direction).toBe('p');
		expect(practice.choices).toEqual([]);
	});
});

describe('across modules', () => {
	it('tags the new modules’ items', () => {
		expect(MODULE_CONCEPTS.dates!('o:5')).toEqual(['ordinal:5']);
		expect(MODULE_CONCEPTS.dates!('d:3.10')).toEqual(['ordinal:3', 'month:10']);
		expect(MODULE_CONCEPTS.prices!('p:350')).toEqual(['number:3', 'number:50']);
		expect(MODULE_CONCEPTS.prices!('p:2000')).toEqual(['number:20']);
		expect(MODULE_CONCEPTS.prices!('m:2.5:kg')).toEqual(['unit:kg']);
		expect(MODULE_CONCEPTS.vocabulary!('p:der Tisch')).toEqual(MODULE_CONCEPTS.articles!('der Tisch'));
		expect(MODULE_CONCEPTS.vocabulary!('r:gehen')).toEqual(['word:gehen']);
		expect(describeConcept('ordinal:3')).toBe('3. · der dritte');
		expect(describeConcept('month:10')).toBe('Oktober');
		expect(describeConcept('unit:kg')).toBe('kg · Kilo');
	});

	it('lists the new content for review with unique ids', () => {
		const items = reviewables();
		expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
		for (const module of ['Vocabulary', 'Dates', 'Prices and measures']) {
			expect(items.some((item) => item.module === module), module).toBe(true);
		}
	});
});
