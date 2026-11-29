import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toGerman } from '#lib/german/numbers.ts';
import { LocalStorageProgressStore, type KeyValueStorage } from '#lib/storage/progress-store.ts';
import { NumbersPractice } from './session.svelte.ts';
import { NUMBERS_MODULE } from './sets.ts';

function memoryStorage(): KeyValueStorage {
	const data = new Map<string, string>();
	return {
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => void data.set(key, value)
	};
}

async function start(storage = memoryStorage()) {
	const store = new LocalStorageProgressStore(storage);
	const practice = new NumbersPractice(store);
	await practice.load();
	return { practice, store, storage };
}

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe('NumbersPractice', () => {
	it('starts with a number from 0–20 only', async () => {
		const { practice } = await start();
		expect(practice.loaded).toBe(true);
		expect(practice.enabledSets).toEqual(['0-10', '11-20']);
		for (let i = 0; i < 60; i++) {
			expect(practice.current).toBeGreaterThanOrEqual(0);
			expect(practice.current).toBeLessThanOrEqual(20);
			practice.submitTyped(toGerman(practice.current!));
			vi.advanceTimersByTime(1000);
		}
	});

	it('marks a correct typed answer, saves it and moves on', async () => {
		const { practice, store } = await start();
		const first = practice.current!;
		vi.advanceTimersByTime(500);
		expect(practice.submitTyped(toGerman(first))).toBe(true);
		expect(practice.phase).toBe('correct');
		expect(practice.lastGrade).toBe('fast');
		expect(practice.sessionAnswers).toBe(1);

		vi.advanceTimersByTime(1000);
		expect(practice.phase).toBe('question');
		expect(practice.current).not.toBe(first);

		const [state] = await store.getCardStates(NUMBERS_MODULE);
		expect(state).toMatchObject({ itemId: String(first), seen: 1, correct: 1, strength: 1 });
		const [attempt] = await store.getAttempts(NUMBERS_MODULE);
		expect(attempt).toMatchObject({ mode: 'typed', correct: true, grade: 'fast' });
	});

	it('grades a slow answer as slow', async () => {
		const { practice } = await start();
		vi.advanceTimersByTime(20_000);
		practice.submitTyped(toGerman(practice.current!));
		expect(practice.lastGrade).toBe('slow');
	});

	it('does not count a correct answer given after a long idle stretch', async () => {
		const { practice, store } = await start();
		vi.advanceTimersByTime(45_000);
		practice.submitTyped(toGerman(practice.current!));
		expect(practice.phase).toBe('correct');
		expect(practice.uncounted).toBe(true);
		expect(practice.lastGrade).toBeNull();
		expect(practice.sessionAnswers).toBe(0);
		expect(await store.getAttempts(NUMBERS_MODULE)).toEqual([]);
		expect(await store.getCardStates(NUMBERS_MODULE)).toEqual([]);
	});

	it('still counts a wrong answer after a long idle stretch', async () => {
		const { practice } = await start();
		vi.advanceTimersByTime(45_000);
		practice.submitTyped(practice.current === 3 ? 'vier' : 'drei');
		expect(practice.phase).toBe('wrong');
		expect(practice.sessionAnswers).toBe(1);
	});

	it('pauses without recording anything and resumes with a different number', async () => {
		const { practice, store } = await start();
		const before = practice.current!;
		practice.pause();
		expect(practice.paused).toBe(true);

		// Nothing is accepted while paused.
		expect(practice.submitTyped(toGerman(before))).toBe(false);
		practice.handleSpeech([String(before)], true);
		practice.reveal();
		expect(practice.phase).toBe('question');
		expect(await store.getAttempts(NUMBERS_MODULE)).toEqual([]);

		// Time spent paused is not thinking time.
		vi.advanceTimersByTime(120_000);
		practice.resume();
		expect(practice.paused).toBe(false);
		expect(practice.current).not.toBe(before);
		practice.submitTyped(toGerman(practice.current!));
		expect(practice.lastGrade).toBe('fast');
		expect(practice.sessionAnswers).toBe(1);
	});

	it('brings the paused number back later', async () => {
		const { practice } = await start();
		const paused = practice.current!;
		practice.pause();
		practice.resume();
		const shown: number[] = [];
		for (let i = 0; i < 25; i++) {
			shown.push(practice.current!);
			practice.submitTyped(toGerman(practice.current!));
			vi.advanceTimersByTime(1000);
		}
		expect(shown).toContain(paused);
	});

	it('does not advance on its own if paused during the confirmation', async () => {
		const { practice } = await start();
		const first = practice.current!;
		practice.submitTyped(toGerman(first));
		practice.pause();
		vi.advanceTimersByTime(5000);
		expect(practice.current).toBe(first);
		expect(practice.paused).toBe(true);
	});

	it('keeps a wrong answer on the same number and grades only the first try', async () => {
		const { practice, store } = await start();
		const first = practice.current!;
		const other = first === 3 ? 'vier' : 'drei';
		practice.submitTyped(other);
		expect(practice.phase).toBe('wrong');
		expect(practice.wrongAnswer).toBe(other);
		expect(practice.current).toBe(first);

		practice.submitTyped(toGerman(first));
		expect(practice.phase).toBe('correct');
		expect(practice.sessionAnswers).toBe(1);
		expect(practice.sessionCorrect).toBe(0);
		expect(await store.getAttempts(NUMBERS_MODULE)).toHaveLength(1);
	});

	it('reports feedback for every answer: the grade first, then plain right or wrong', async () => {
		const { practice } = await start();
		const feedback = vi.fn();
		practice.onfeedback = feedback;

		practice.submitTyped(toGerman(practice.current!));
		expect(feedback).toHaveBeenLastCalledWith('fast');
		vi.advanceTimersByTime(1000);

		const other = practice.current === 3 ? 'vier' : 'drei';
		practice.submitTyped(other);
		expect(feedback).toHaveBeenLastCalledWith('wrong');
		practice.submitTyped(toGerman(practice.current!));
		expect(feedback).toHaveBeenLastCalledWith('ok');
		expect(feedback).toHaveBeenCalledTimes(3);
	});

	it('remembers the sound setting, on by default', async () => {
		const storage = memoryStorage();
		const { practice } = await start(storage);
		expect(practice.soundEnabled).toBe(true);
		await practice.setSoundEnabled(false);
		const { practice: reloaded } = await start(storage);
		expect(reloaded.soundEnabled).toBe(false);
	});

	it('ignores empty input', async () => {
		const { practice } = await start();
		expect(practice.submitTyped('   ')).toBe(false);
		expect(practice.phase).toBe('question');
	});

	it('shows the answer on request and counts it as wrong', async () => {
		const { practice, store } = await start();
		const first = practice.current!;
		practice.reveal();
		expect(practice.phase).toBe('revealed');
		expect(practice.word).toBe(toGerman(first));
		const [state] = await store.getCardStates(NUMBERS_MODULE);
		expect(state).toMatchObject({ wrong: 1, correct: 0 });

		practice.submitTyped(toGerman(first));
		expect(practice.phase).toBe('correct');
	});

	it('accepts a final spoken answer, as digits or words', async () => {
		const { practice } = await start();
		const used = vi.fn();
		practice.onvoiceused = used;
		practice.handleSpeech([String(practice.current)], true);
		expect(practice.phase).toBe('correct');
		expect(used).toHaveBeenCalledOnce();

		vi.advanceTimersByTime(1000);
		practice.handleSpeech(['Hallo', toGerman(practice.current!)], true);
		expect(practice.phase).toBe('correct');
	});

	it('waits for an interim result to settle, so "drei" is not taken from "dreißig"', async () => {
		const storage = memoryStorage();
		const { practice } = await start(storage);
		// Answer until 3 comes up.
		for (let i = 0; i < 200 && practice.current !== 3; i++) {
			practice.submitTyped(toGerman(practice.current!));
			vi.advanceTimersByTime(1000);
		}
		expect(practice.current).toBe(3);

		practice.handleSpeech(['drei'], false);
		expect(practice.phase).toBe('question');
		vi.advanceTimersByTime(200);
		practice.handleSpeech(['dreißig'], false);
		vi.advanceTimersByTime(1000);
		expect(practice.phase).toBe('question');
		practice.handleSpeech(['dreißig'], true);
		expect(practice.phase).toBe('wrong');

		// A settled interim result is accepted without waiting for the final one.
		practice.handleSpeech(['drei'], false);
		vi.advanceTimersByTime(500);
		expect(practice.phase).toBe('correct');
	});

	it('treats speech without a number as noise', async () => {
		const { practice } = await start();
		practice.handleSpeech(['guten Morgen'], true);
		expect(practice.phase).toBe('question');
		expect(practice.sessionAnswers).toBe(0);
	});

	it('enables more sets, keeps at least one, and remembers the choice', async () => {
		const storage = memoryStorage();
		const { practice } = await start(storage);
		await practice.toggleSet('1000-9999', true);
		expect(practice.enabledSets).toEqual(['0-10', '11-20', '1000-9999']);
		await practice.toggleSet('0-10', false);
		await practice.toggleSet('11-20', false);
		expect(practice.enabledSets).toEqual(['1000-9999']);
		expect(practice.current).toBeGreaterThanOrEqual(1000);
		await practice.toggleSet('1000-9999', false);
		expect(practice.enabledSets).toEqual(['1000-9999']);

		const { practice: reloaded } = await start(storage);
		expect(reloaded.enabledSets).toEqual(['1000-9999']);
	});

	it('can be narrowed to 0–10 for a beginner', async () => {
		const { practice } = await start();
		await practice.toggleSet('11-20', false);
		expect(practice.enabledSets).toEqual(['0-10']);
		for (let i = 0; i < 40; i++) {
			expect(practice.current).toBeLessThanOrEqual(10);
			practice.submitTyped(toGerman(practice.current!));
			vi.advanceTimersByTime(1000);
		}
	});

	it('turns a saved "0-20" choice into the two sets that replaced it', async () => {
		const storage = memoryStorage();
		await new LocalStorageProgressStore(storage).putSettings({
			module: NUMBERS_MODULE,
			enabledSets: ['0-20', 'tens'],
			micEnabled: true,
			soundEnabled: true,
			updatedAt: new Date().toISOString()
		});
		const { practice } = await start(storage);
		expect(practice.enabledSets).toEqual(['0-10', '11-20', 'tens']);
	});

	it('practises only the drill numbers when a drill is the only set on', async () => {
		const { practice } = await start();
		await practice.toggleSet('confused', true);
		await practice.toggleSet('0-10', false);
		await practice.toggleSet('11-20', false);
		const allowed = [13, 14, 15, 16, 17, 18, 19, 30, 40, 50, 60, 70, 80, 90];
		const shown = new Set<number>();
		for (let i = 0; i < 40; i++) {
			expect(allowed).toContain(practice.current);
			shown.add(practice.current!);
			practice.submitTyped(toGerman(practice.current!));
			vi.advanceTimersByTime(1000);
		}
		expect(shown.size).toBe(allowed.length);
	});

	it('shows the year reading only while the Years drill is on', async () => {
		const { practice } = await start();
		await practice.toggleSet('years', true);
		await practice.toggleSet('0-10', false);
		await practice.toggleSet('11-20', false);
		for (let i = 0; i < 300 && practice.current! >= 2000; i++) {
			practice.submitTyped(String(practice.current));
			vi.advanceTimersByTime(1000);
		}
		expect(practice.current).toBeLessThan(2000);
		expect(practice.yearWord).toMatch(/^neunzehnhundert/);
		expect(practice.submitTyped(practice.yearWord)).toBe(true);
		expect(practice.phase).toBe('correct');

		await practice.toggleSet('1000-9999', true);
		await practice.toggleSet('years', false);
		expect(practice.yearWord).toBe('');
	});

	it('starts the next visit with the weakest number', async () => {
		const storage = memoryStorage();
		const { practice } = await start(storage);
		const missed = practice.current!;
		practice.reveal();
		practice.next();
		for (let i = 0; i < 3; i++) {
			if (practice.current === missed) break;
			practice.submitTyped(toGerman(practice.current!));
			vi.advanceTimersByTime(1000);
		}
		const { practice: nextVisit } = await start(storage);
		expect(nextVisit.current).toBe(missed);
	});
});
