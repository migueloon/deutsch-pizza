import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalStorageProgressStore, type KeyValueStorage } from '#lib/storage/progress-store.ts';
import { TOPICS, TWINS } from './nouns.ts';
import { ARTICLES, endingRule } from './rules.ts';
import { ArticlesPractice, articleIn } from './session.svelte.ts';
import { ARTICLES_MODULE, ARTICLE_SETS, NOUNS, sanitizeEnabledSets } from './sets.ts';

function memoryStorage(): KeyValueStorage {
	const data = new Map<string, string>();
	return {
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => void data.set(key, value)
	};
}

async function start() {
	const store = new LocalStorageProgressStore(memoryStorage());
	const practice = new ArticlesPractice(store);
	await practice.load();
	return { practice, store };
}

const noun = (id: string) => NOUNS.get(id)!;

describe('noun list', () => {
	const entries = [...TOPICS.flatMap((topic) => topic.nouns), ...TWINS];

	it('has well-formed entries', () => {
		for (const entry of entries) {
			expect(entry, entry).toMatch(/^(der|die|das) [A-ZÄÖÜ][\p{L}-]+\|[^|]+(\|[!@].+)?$/u);
		}
	});

	it('lists no noun twice within the topics', () => {
		const phrases = TOPICS.flatMap((topic) => topic.nouns).map((entry) => entry.split('|')[0]);
		const repeated = phrases.filter((phrase, index) => phrases.indexOf(phrase) !== index);
		expect(repeated).toEqual([]);
	});

	it('gives the same word two genders only among the twins', () => {
		const words = TOPICS.flatMap((topic) => topic.nouns).map((entry) => entry.split('|')[0].split(' ')[1]);
		expect(words.filter((word, index) => words.indexOf(word) !== index)).toEqual([]);
	});

	it('explains every noun that has a note', () => {
		for (const item of NOUNS.values()) expect(item.rule, item.id).not.toBeUndefined();
	});

	it('fills every set', () => {
		for (const set of ARTICLE_SETS) expect(set.items().length, set.id).toBeGreaterThan(5);
	});
});

describe('ending rules', () => {
	it('finds the rule a noun follows', () => {
		expect(endingRule('Wohnung', 'die')?.ending).toBe('ung');
		expect(endingRule('Brötchen', 'das')?.ending).toBe('chen');
		expect(endingRule('Medikament', 'das')?.ending).toBe('ment');
		expect(endingRule('Student', 'der')?.ending).toBe('ent');
		expect(endingRule('Lampe', 'die')?.strength).toBe('mostly');
	});

	it('reports no rule where the ending is a coincidence', () => {
		expect(endingRule('Baum', 'der')).toBeNull();
		expect(endingRule('Ei', 'das')).toBeNull();
		expect(endingRule('Idee', 'die')).toBeNull();
		expect(endingRule('Kuchen', 'der')).toBeNull();
	});

	it('keeps traps out of the rule drill and puts them in their own', () => {
		const rules = ARTICLE_SETS.find((set) => set.id === 'rules')!.items();
		const traps = ARTICLE_SETS.find((set) => set.id === 'traps')!.items();
		expect(rules).toContain('die Wohnung');
		expect(rules).not.toContain('die Lampe');
		expect(rules).not.toContain('das Mädchen');
		expect(traps).toContain('das Mädchen');
		expect(traps).toContain('der Käse');
		expect(noun('das Mädchen').rule).toContain('-chen');
	});
});

describe('articleIn', () => {
	const tisch = noun('der Tisch');

	it('reads a tap or typed article', () => {
		for (const article of ARTICLES) expect(articleIn(article, tisch, false)).toBe(article);
		expect(articleIn('Der Tisch', tisch, false)).toBe('der');
		expect(articleIn('Tisch', tisch, false)).toBeNull();
	});

	it('reads a spoken article before the noun', () => {
		expect(articleIn('der Tisch', tisch, true)).toBe('der');
		expect(articleIn('äh das Tisch', tisch, true)).toBe('das');
		expect(articleIn('die U-Bahn', noun('die U-Bahn'), true)).toBe('die');
		expect(articleIn('das Brötchen.', noun('das Brötchen'), true)).toBe('das');
	});

	it('ignores speech without an article and noun', () => {
		expect(articleIn('Tisch', tisch, true)).toBeNull();
		expect(articleIn('die Lampe', tisch, true)).toBeNull();
		expect(articleIn('ein Tisch', tisch, true)).toBeNull();
	});
});

describe('ArticlesPractice', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('starts with the default topics and the microphone off', async () => {
		const { practice } = await start();
		expect(practice.enabledSets).toEqual(['essen', 'familie']);
		expect(practice.micEnabled).toBe(false);
		expect(practice.noun).not.toBeNull();
		expect(sanitizeEnabledSets(['nope'])).toEqual(['essen', 'familie']);
	});

	it('accepts the right article, saves it and moves on', async () => {
		const { practice, store } = await start();
		const first = practice.noun!;
		vi.advanceTimersByTime(500);
		practice.choose(first.article);
		expect(practice.phase).toBe('correct');
		expect(practice.lastGrade).toBe('fast');
		const states = await store.getCardStates(ARTICLES_MODULE);
		expect(states.map((state) => state.itemId)).toEqual([first.id]);
		vi.advanceTimersByTime(1000);
		expect(practice.phase).toBe('question');
		expect(practice.noun!.id).not.toBe(first.id);
	});

	it('counts a wrong article as a miss and keeps the answer until continued', async () => {
		const { practice } = await start();
		const first = practice.noun!;
		const wrong = ARTICLES.find((article) => article !== first.article)!;
		practice.choose(wrong);
		expect(practice.phase).toBe('wrong');
		expect(practice.wrongAnswer).toBe(wrong);
		practice.choose(first.article);
		expect(practice.phase).toBe('correct');
		expect(practice.sessionCorrect).toBe(0);
		expect(practice.held).toBe(true);
		vi.advanceTimersByTime(60_000);
		expect(practice.noun!.id).toBe(first.id);
		practice.continue();
		expect(practice.held).toBe(false);
		expect(practice.noun!.id).not.toBe(first.id);
		expect(practice.previous).toBe(first.id);
	});

	it('continues by itself after a miss when set to, unless held', async () => {
		const { practice } = await start();
		practice.autoContinueMs = 4000;
		const miss = () => {
			const noun = practice.noun!;
			practice.choose(ARTICLES.find((article) => article !== noun.article)!);
			practice.choose(noun.article);
			return noun.id;
		};
		const first = miss();
		expect(practice.countdownMs).toBe(4000);
		vi.advanceTimersByTime(4100);
		expect(practice.noun!.id).not.toBe(first);

		const second = miss();
		practice.hold();
		expect(practice.countdownMs).toBeNull();
		vi.advanceTimersByTime(10_000);
		expect(practice.noun!.id).toBe(second);
	});

	it('moves on at once after a revealed answer is given', async () => {
		const { practice } = await start();
		const first = practice.noun!;
		practice.reveal();
		practice.choose(first.article);
		expect(practice.held).toBe(false);
		vi.advanceTimersByTime(1000);
		expect(practice.noun!.id).not.toBe(first.id);
	});

	it('takes a spoken answer', async () => {
		const { practice } = await start();
		const first = practice.noun!;
		practice.handleSpeech([first.id], true);
		expect(practice.phase).toBe('correct');
	});
});
