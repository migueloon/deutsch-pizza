import { describe, expect, it } from 'vitest';
import { newCardState } from '#lib/srs/scheduler.ts';
import type { Attempt } from '#lib/srs/types.ts';
import { LocalStorageProgressStore, type KeyValueStorage } from './progress-store';

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
	const data = new Map<string, string>();
	return {
		data,
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => void data.set(key, value)
	};
}

const NOW = new Date('2026-11-28T12:00:00Z');

function attempt(id: string, module = 'numbers'): Attempt {
	return {
		id,
		module,
		itemId: '5',
		mode: 'typed',
		grade: 'fast',
		correct: true,
		responseMs: 1500,
		thinkMs: 300,
		answer: 'fünf',
		createdAt: NOW.toISOString()
	};
}

describe('LocalStorageProgressStore', () => {
	it('saves card states by (module, itemId) and survives a reload', async () => {
		const storage = memoryStorage();
		const store = new LocalStorageProgressStore(storage);
		await store.putCardState(newCardState('numbers', '5', NOW));
		await store.putCardState({ ...newCardState('numbers', '5', NOW), strength: 4 });
		await store.putCardState(newCardState('verbs', '5', NOW));

		const reloaded = new LocalStorageProgressStore(storage);
		const rows = await reloaded.getCardStates('numbers');
		expect(rows).toHaveLength(1);
		expect(rows[0].strength).toBe(4);
	});

	it('appends attempts and keeps settings per module', async () => {
		const store = new LocalStorageProgressStore(memoryStorage());
		await store.addAttempt(attempt('a'));
		await store.addAttempt(attempt('b'));
		expect((await store.getAttempts('numbers')).map((a) => a.id)).toEqual(['a', 'b']);

		expect(await store.getSettings('numbers')).toBeNull();
		const settings = {
			module: 'numbers',
			enabledSets: ['0-20', 'tens'],
			micEnabled: true,
			soundEnabled: true,
			updatedAt: NOW.toISOString()
		};
		await store.putSettings(settings);
		expect(await store.getSettings('numbers')).toEqual(settings);
	});

	it('resets one module without touching another or the settings', async () => {
		const store = new LocalStorageProgressStore(memoryStorage());
		await store.putCardState(newCardState('numbers', '5', NOW));
		await store.putCardState(newCardState('verbs', 'sein', NOW));
		await store.addAttempt(attempt('a'));
		await store.putSettings({
			module: 'numbers',
			enabledSets: ['0-20'],
			micEnabled: false,
			soundEnabled: true,
			updatedAt: NOW.toISOString()
		});

		await store.resetProgress('numbers');
		expect(await store.getCardStates('numbers')).toEqual([]);
		expect(await store.getAttempts('numbers')).toEqual([]);
		expect(await store.getCardStates('verbs')).toHaveLength(1);
		expect(await store.getSettings('numbers')).not.toBeNull();
	});

	it('treats corrupt stored data as empty', async () => {
		const storage = memoryStorage();
		storage.data.set('deutsch-pizza:v1:card_state', '{not json');
		expect(await new LocalStorageProgressStore(storage).getCardStates('numbers')).toEqual([]);
	});
});
