import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalStorageProgressStore, type KeyValueStorage } from '#lib/storage/progress-store.ts';
import { TimePractice } from './session.svelte.ts';
import { TIME_MODULE } from './sets.ts';

function memoryStorage(): KeyValueStorage {
	const data = new Map<string, string>();
	return {
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => void data.set(key, value)
	};
}

async function start(storage = memoryStorage(), random?: () => number) {
	const store = new LocalStorageProgressStore(storage);
	const practice = new TimePractice(store, random);
	await practice.load();
	return { practice, store, storage };
}

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe('TimePractice', () => {
	it('starts with full and half hours, on either clock face', async () => {
		const { practice } = await start();
		expect(practice.enabledSets).toEqual(['full', 'half']);
		expect(practice.options).toEqual({ analog: true, digital: true });
		const faces = new Set<string>();
		for (let i = 0; i < 40; i++) {
			expect([0, 30]).toContain(practice.time!.minute);
			faces.add(practice.face);
			practice.submitTyped(practice.german!.everyday);
			vi.advanceTimersByTime(1000);
		}
		expect(faces).toEqual(new Set(['analog', 'digital']));
	});

	it('accepts the everyday and the official form, typed', async () => {
		const { practice, store } = await start();
		practice.submitTyped(`Es ist ${practice.german!.everyday} ${practice.german!.dayPart}.`);
		expect(practice.phase).toBe('correct');
		vi.advanceTimersByTime(1000);
		practice.submitTyped(practice.german!.official);
		expect(practice.phase).toBe('correct');
		const attempts = await store.getAttempts(TIME_MODULE);
		expect(attempts).toHaveLength(2);
		expect(attempts.every((attempt) => attempt.correct)).toBe(true);
	});

	it('uses the more generous speed thresholds', async () => {
		const { practice } = await start();
		// 2 s of thinking would only be "ok" for a number, but is fast for a clock.
		vi.advanceTimersByTime(2000 + 300 + 220 * practice.german!.everyday.length);
		practice.submitTyped(practice.german!.everyday);
		expect(practice.lastGrade).toBe('fast');
	});

	it('marks another time, and digits when typed, as wrong', async () => {
		const { practice } = await start();
		practice.submitTyped(practice.item!);
		expect(practice.phase).toBe('wrong');
		practice.submitTyped(practice.time!.hour % 12 === 3 ? 'vier Uhr zehn' : 'drei Uhr zehn');
		expect(practice.phase).toBe('wrong');
		expect(practice.sessionAnswers).toBe(1);
	});

	it('accepts spoken digits and ignores speech that is not a time', async () => {
		const { practice } = await start();
		practice.handleSpeech(['wie spät ist es'], true);
		expect(practice.phase).toBe('question');
		expect(practice.sessionAnswers).toBe(0);
		practice.handleSpeech([`${practice.item} Uhr`], true);
		expect(practice.phase).toBe('correct');
	});

	it('waits for an unfinished phrase before accepting it', async () => {
		const { practice } = await start();
		await practice.toggleSet('half', false);
		// On a full hour, the hour word alone is a correct answer ("sieben") —
		// but it is also how "sieben nach sieben" begins.
		const hourWord = practice.german!.everyday.split(' ')[0];
		practice.handleSpeech([hourWord], false);
		vi.advanceTimersByTime(500);
		expect(practice.phase).toBe('question');
		practice.handleSpeech([`${hourWord} nach ${hourWord}`], false);
		vi.advanceTimersByTime(3000);
		expect(practice.phase).toBe('question');

		// Left alone long enough, the short answer counts.
		practice.handleSpeech([hourWord], false);
		vi.advanceTimersByTime(900);
		expect(practice.phase).toBe('correct');
	});

	it('keeps one clock face on, switches face at once, and remembers the choice', async () => {
		const storage = memoryStorage();
		const { practice } = await start(storage);
		await practice.setOption('analog', false);
		expect(practice.options).toEqual({ analog: false, digital: true });
		expect(practice.face).toBe('digital');
		await practice.setOption('digital', false);
		expect(practice.options.digital).toBe(true);
		for (let i = 0; i < 20; i++) {
			expect(practice.face).toBe('digital');
			practice.submitTyped(practice.german!.everyday);
			vi.advanceTimersByTime(1000);
		}

		const { practice: reloaded } = await start(storage);
		expect(reloaded.options).toEqual({ analog: false, digital: true });
	});

	it('pauses and resumes with another time', async () => {
		const { practice } = await start();
		const before = practice.item;
		practice.pause();
		expect(practice.submitTyped(practice.german!.everyday)).toBe(false);
		practice.resume();
		expect(practice.item).not.toBe(before);
	});
});
