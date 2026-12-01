import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toGerman } from '#lib/german/numbers.ts';
import { NumbersPractice } from '#lib/modules/numbers/session.svelte.ts';
import { NUMBERS_MODULE } from '#lib/modules/numbers/sets.ts';
import { MASTERY, SRS } from '#lib/srs/config.ts';
import { newCardState } from '#lib/srs/scheduler.ts';
import type { Attempt, CardState } from '#lib/srs/types.ts';
import { LocalStorageProgressStore, type KeyValueStorage } from '#lib/storage/progress-store.ts';
import { isMastered, setMastery } from './mastery.ts';
import { SessionRecorder, backfillTime } from './recorder.ts';
import { formatDuration } from './stats.ts';

function memoryStore() {
	const data = new Map<string, string>();
	const storage: KeyValueStorage = {
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => void data.set(key, value)
	};
	return new LocalStorageProgressStore(storage);
}

function card(itemId: string, strength: number, extra: Partial<CardState> = {}): CardState {
	return { ...newCardState('m', itemId, new Date(0)), strength, seen: 4, correct: 4, ...extra };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('setMastery', () => {
	const ten = new Set(Array.from({ length: 10 }, (_, n) => String(n)));

	it('needs 90% of a small set', () => {
		const eight = [...ten].slice(0, 8).map((id) => card(id, MASTERY.itemStrength));
		expect(setMastery(ten, eight)).toMatchObject({ size: 10, needed: 9, mastered: 8, done: false });
		const nine = [...eight, card('8', MASTERY.itemStrength)];
		expect(setMastery(ten, nine).done).toBe(true);
	});

	it('does not count weak, unseen or foreign cards', () => {
		const states = [card('0', MASTERY.itemStrength - 1), card('1', 8, { seen: 0 }), card('99', 8)];
		expect(setMastery(ten, states)).toMatchObject({ practised: 1, mastered: 0 });
		expect(isMastered(undefined)).toBe(false);
	});

	it('judges a large set on what was practised, with a minimum', () => {
		const big = new Set(Array.from({ length: 900 }, (_, n) => String(n)));
		const practised = (count: number) =>
			Array.from({ length: count }, (_, n) => card(String(n), MASTERY.itemStrength));
		expect(setMastery(big, practised(50))).toMatchObject({ needed: 54, done: false });
		expect(setMastery(big, practised(54)).done).toBe(true);
		const mixed = [...practised(60), ...Array.from({ length: 40 }, (_, n) => card(String(100 + n), 1))];
		expect(setMastery(big, mixed)).toMatchObject({ practised: 100, needed: 90, done: false });
	});

	it('adds up time and answers of the set', () => {
		const states = [card('0', 5, { activeMs: 4000 }), card('1', 2, { activeMs: 6000 })];
		expect(setMastery(ten, states)).toMatchObject({ activeMs: 10_000, answers: 8 });
	});
});

describe('SessionRecorder', () => {
	it('counts time between start and stop, capped per stretch', async () => {
		const store = memoryStore();
		const recorder = new SessionRecorder(store, 'm');
		await recorder.load();
		recorder.start();
		vi.advanceTimersByTime(5000);
		expect(recorder.lap()).toBe(5000);
		vi.advanceTimersByTime(10 * 60_000);
		expect(recorder.lap()).toBe(SRS.idleLimitMs);
		recorder.stop();
		vi.advanceTimersByTime(60_000);
		expect(recorder.lap()).toBe(0);
		expect(recorder.moduleActiveMs).toBe(5000 + SRS.idleLimitMs);
	});

	it('saves the sitting only once it has an answer, and continues the totals next time', async () => {
		const store = memoryStore();
		const first = new SessionRecorder(store, 'm');
		await first.load();
		first.start();
		vi.advanceTimersByTime(3000);
		first.stop();
		expect(await store.getSessions('m')).toEqual([]);

		first.start();
		vi.advanceTimersByTime(2000);
		first.answer(true);
		first.answer(false);
		const [saved] = await store.getSessions('m');
		expect(saved).toMatchObject({ module: 'm', activeMs: 5000, answers: 2, correct: 1, estimated: false });

		const second = new SessionRecorder(store, 'm');
		await second.load();
		expect(second.moduleActiveMs).toBe(5000);
		expect(second.rounds).toBe(2);
	});

	it('records a milestone once', async () => {
		const store = memoryStore();
		const recorder = new SessionRecorder(store, 'm');
		await recorder.load();
		recorder.reach('set_mastered', 'a', 1000, 12);
		recorder.reach('set_mastered', 'a', 9999, 99);
		expect(await store.getMilestones('m')).toHaveLength(1);
		const again = new SessionRecorder(store, 'm');
		await again.load();
		expect(again.hasReached('set_mastered', 'a')).toBe(true);
		expect(again.hasReached('set_mastered', 'b')).toBe(false);
	});
});

describe('backfillTime', () => {
	const attempt = (itemId: string, responseMs: number, at: string): Attempt => ({
		id: crypto.randomUUID(),
		module: 'm',
		itemId,
		mode: 'typed',
		grade: 'ok',
		correct: true,
		responseMs,
		thinkMs: responseMs,
		answer: '',
		createdAt: at
	});

	it('estimates past time from the answer log, once', async () => {
		const store = memoryStore();
		await store.putCardState({ ...card('a', 2), activeMs: undefined });
		await store.addAttempt(attempt('a', 2000, '2026-01-01T10:00:00.000Z'));
		await store.addAttempt(attempt('a', 90_000, '2026-01-02T10:00:00.000Z'));
		await store.addAttempt(attempt('b', 1000, '2026-01-03T10:00:00.000Z'));

		await backfillTime(store, 'm');
		await backfillTime(store, 'm');
		const sessions = await store.getSessions('m');
		expect(sessions).toHaveLength(1);
		expect(sessions[0]).toMatchObject({
			estimated: true,
			answers: 3,
			activeMs: 2000 + SRS.idleLimitMs + 1000,
			startedAt: '2026-01-01T10:00:00.000Z',
			endedAt: '2026-01-03T10:00:00.000Z'
		});
		expect((await store.getCardStates('m'))[0].activeMs).toBe(2000 + SRS.idleLimitMs);
	});

	it('does nothing without earlier answers', async () => {
		const store = memoryStore();
		await backfillTime(store, 'm');
		expect(await store.getSessions('m')).toEqual([]);
	});
});

describe('time tracking while practising', () => {
	async function start(store = memoryStore()) {
		const practice = new NumbersPractice(store);
		await practice.load();
		return { practice, store };
	}
	const answer = (practice: NumbersPractice) => practice.submitTyped(toGerman(practice.current!));

	it('records question and feedback time on the card and the sitting', async () => {
		const { practice, store } = await start();
		const first = practice.item!;
		vi.advanceTimersByTime(2000);
		answer(practice);
		vi.advanceTimersByTime(900);
		expect(practice.item).not.toBe(first);

		const states = await store.getCardStates(NUMBERS_MODULE);
		expect(states.find((state) => state.itemId === first)!.activeMs).toBe(2900);
		vi.advanceTimersByTime(1000);
		answer(practice);
		const [session] = await store.getSessions(NUMBERS_MODULE);
		expect(session).toMatchObject({ answers: 2, correct: 2, activeMs: 3900 });
	});

	it('leaves pauses out', async () => {
		const { practice, store } = await start();
		vi.advanceTimersByTime(1000);
		answer(practice);
		vi.advanceTimersByTime(900);
		practice.pause();
		vi.advanceTimersByTime(10 * 60_000);
		practice.resume();
		vi.advanceTimersByTime(1000);
		answer(practice);
		const [session] = await store.getSessions(NUMBERS_MODULE);
		expect(session.activeMs).toBe(2900);
	});

	it('caps a long idle stretch', async () => {
		const { practice, store } = await start();
		vi.advanceTimersByTime(1000);
		answer(practice);
		vi.advanceTimersByTime(900);
		vi.advanceTimersByTime(20 * 60_000);
		practice.reveal();
		const [session] = await store.getSessions(NUMBERS_MODULE);
		expect(session.activeMs).toBe(1900 + SRS.idleLimitMs);
	});

	it('marks items and then the set as mastered, with what it took', async () => {
		const { practice, store } = await start();
		await practice.toggleSet('11-20', false);
		// Fast answers until all eleven numbers of 0–10 are strong.
		for (let i = 0; i < 400; i++) {
			vi.advanceTimersByTime(300);
			answer(practice);
			vi.advanceTimersByTime(900);
			if ((await store.getMilestones(NUMBERS_MODULE)).length > 0) break;
		}
		const milestones = await store.getMilestones(NUMBERS_MODULE);
		expect(milestones).toHaveLength(1);
		expect(milestones[0]).toMatchObject({ kind: 'set_mastered', setId: '0-10' });
		expect(milestones[0].answers).toBeGreaterThanOrEqual(10 * MASTERY.itemStrength);
		expect(milestones[0].activeMs).toBeGreaterThan(0);
		expect(milestones[0].moduleActiveMs).toBeGreaterThanOrEqual(milestones[0].activeMs);

		const mastered = (await store.getCardStates(NUMBERS_MODULE)).filter((state) => state.masteredAt);
		expect(mastered.length).toBeGreaterThanOrEqual(10);
		expect(mastered[0].seenAtMastery).toBeGreaterThanOrEqual(MASTERY.itemStrength);
		expect(mastered[0].activeMsAtMastery).toBeGreaterThan(0);
	});
});

describe('formatDuration', () => {
	it('reads naturally at every size', () => {
		expect(formatDuration(0)).toBe('0 s');
		expect(formatDuration(45_400)).toBe('45 s');
		expect(formatDuration(12 * 60_000)).toBe('12 min');
		expect(formatDuration(65 * 60_000)).toBe('1 h 05 min');
	});
});
