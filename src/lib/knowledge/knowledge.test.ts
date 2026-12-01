import { describe, expect, it } from 'vitest';
import { describeConcept, MODULE_CONCEPTS } from '#lib/modules/subjects.ts';
import { Session, newCardState } from '#lib/srs/scheduler.ts';
import type { CardState } from '#lib/srs/types.ts';
import { LocalStorageProgressStore, type KeyValueStorage } from '#lib/storage/progress-store.ts';
import {
	conceptKnowledge,
	familiarityFrom,
	nudgeOthers,
	weakestConcepts,
	type ConceptRegistry
} from './knowledge.ts';

const registry: ConceptRegistry = {
	say: (id) => [`number:${id}`],
	hear: (id) => [`number:${id}`],
	price: (id) => id.split('+').map((part) => `number:${part}`)
};

function card(module: string, itemId: string, strength: number, extra: Partial<CardState> = {}): CardState {
	return { ...newCardState(module, itemId, new Date(0)), strength, seen: 4, correct: 3, wrong: 1, ...extra };
}

function memoryStore() {
	const data = new Map<string, string>();
	const storage: KeyValueStorage = {
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => void data.set(key, value)
	};
	return new LocalStorageProgressStore(storage);
}

describe('conceptKnowledge', () => {
	it('combines the cards of every module about a concept', () => {
		const known = conceptKnowledge(
			[card('say', '17', 6), card('hear', '17', 2), card('say', '3', 8), card('other', 'x', 1)],
			registry
		);
		expect(known.get('number:17')).toMatchObject({ strength: 4, seen: 8, correct: 6, modules: ['hear', 'say'] });
		expect(known.get('number:3')?.modules).toEqual(['say']);
		expect(known.size).toBe(2);
	});

	it('ignores cards never practised', () => {
		expect(conceptKnowledge([card('say', '5', 0, { seen: 0 })], registry).size).toBe(0);
	});

	it('lists the weakest concepts that were missed', () => {
		const known = conceptKnowledge(
			[card('say', '17', 1), card('say', '3', 8, { correct: 4, wrong: 0 }), card('say', '30', 3)],
			registry
		);
		expect(weakestConcepts(known).map((item) => item.concept)).toEqual(['number:17', 'number:30']);
	});
});

describe('familiarityFrom', () => {
	it('rates an item by what other modules know of its concepts', () => {
		const familiar = familiarityFrom([card('say', '17', 6), card('say', '3', 2)], registry, registry.price)!;
		expect(familiar('17')).toBe(6);
		expect(familiar('17+3')).toBe(4);
		expect(familiar('99')).toBe(0);
	});

	it('is absent when there is nothing to go on', () => {
		expect(familiarityFrom([], registry, registry.hear)).toBeUndefined();
		expect(familiarityFrom([card('say', '17', 6)], registry, undefined)).toBeUndefined();
	});

	it('makes a session introduce familiar items first', () => {
		const familiar = (id: string) => ({ a: 0, b: 5, c: 2 })[id] ?? 0;
		const session = new Session([['a', 'b', 'c']], new Map(), () => 0.5, familiar);
		const order = [];
		for (let i = 0; i < 3; i++) {
			const id = session.next()!;
			order.push(id);
			session.answer(id, 'fast', 8);
		}
		expect(order).toEqual(['b', 'c', 'a']);
	});
});

describe('nudgeOthers', () => {
	const now = new Date('2026-12-01T12:00:00.000Z');

	it('lowers the same concept in other modules after a miss, once a day', async () => {
		const store = memoryStore();
		await store.putCardState(card('say', '17', 6));
		await store.putCardState(card('hear', '17', 4));
		await store.putCardState(card('hear', '18', 4));
		await store.putCardState(card('price', '17+3', 5));

		expect(await nudgeOthers(store, registry, 'say', '17', now)).toBe(2);
		const strength = async (module: string, id: string) =>
			(await store.getCardStates(module)).find((state) => state.itemId === id)!.strength;
		expect(await strength('say', '17')).toBe(6);
		expect(await strength('hear', '17')).toBe(3);
		expect(await strength('hear', '18')).toBe(4);
		expect(await strength('price', '17+3')).toBe(4);

		expect(await nudgeOthers(store, registry, 'say', '17', new Date('2026-12-01T20:00:00.000Z'))).toBe(0);
		expect(await nudgeOthers(store, registry, 'say', '17', new Date('2026-12-02T08:00:00.000Z'))).toBe(2);
	});

	it('leaves alone a miss on an item about several things', async () => {
		const store = memoryStore();
		await store.putCardState(card('say', '17', 6));
		expect(await nudgeOthers(store, registry, 'price', '17+3', now)).toBe(0);
	});

	it('never goes below zero or touches unseen cards', async () => {
		const store = memoryStore();
		await store.putCardState(card('hear', '17', 0));
		await store.putCardState(card('hear', '17b', 3, { seen: 0 }));
		expect(await nudgeOthers(store, registry, 'say', '17', now)).toBe(0);
	});
});

describe('the modules’ concepts', () => {
	it('tags numbers, times and nouns', () => {
		expect(MODULE_CONCEPTS.numbers!('17')).toEqual(['number:17']);
		expect(MODULE_CONCEPTS.time!('16:45')).toEqual(['time:quarter']);
		expect(MODULE_CONCEPTS.time!('03:12')).toEqual(['time:minute', 'number:12']);
		expect(MODULE_CONCEPTS.articles!('der Tisch')).toEqual(['noun:Tisch']);
	});

	it('describes a concept in words', () => {
		expect(describeConcept('number:17')).toBe('17 · siebzehn');
		expect(describeConcept('time:half')).toBe('Half hours');
		expect(describeConcept('noun:See')).toBe('der See / die See');
	});
});
