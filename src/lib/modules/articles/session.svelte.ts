import { normalize } from '#lib/german/numbers.ts';
import { Practice, type Subject, type Verdict } from '#lib/practice/practice.svelte.ts';
import type { ProgressStore } from '#lib/storage/progress-store.ts';
import { ARTICLES, type Article } from './rules.ts';
import {
	ARTICLES_MODULE,
	ARTICLE_SETS,
	NOUNS,
	nounConcepts,
	sanitizeEnabledSets,
	type Noun
} from './sets.ts';

/** The article an answer names, or null. Spoken answers must be "der Tisch", or just "der". */
export function articleIn(text: string, noun: Noun, spoken: boolean): Article | null {
	const flat = normalize(text);
	const word = normalize(noun.word);
	const alone = ARTICLES.find((article) => flat === article || flat === article + word);
	if (alone || !spoken) return alone ?? null;
	// Somewhere in a longer phrase: "äh, die Lampe".
	const at = flat.lastIndexOf(word);
	if (at < 3) return null;
	const before = flat.slice(at - 3, at);
	return ARTICLES.find((article) => article === before) ?? null;
}

const subject: Subject = {
	module: ARTICLES_MODULE,
	sets: ARTICLE_SETS,
	sanitizeSets: sanitizeEnabledSets,
	concepts: nounConcepts,
	judge(itemId, text, spoken): Verdict {
		const noun = NOUNS.get(itemId);
		if (!noun) return 'noise';
		const article = articleIn(text, noun, spoken);
		// A tap or typed text is always an attempt; speech without an article is noise.
		if (article === null) return spoken ? 'noise' : 'wrong';
		return article === noun.article ? 'correct' : 'wrong';
	},
	// The answer is one tap, so no time is granted for writing it out.
	answerLength: () => 0,
	// Tapping is the main way to answer; the microphone is there for those who want it.
	micDefault: false
};

/** Practising noun genders: an item is a noun, answered with der, die or das. */
export class ArticlesPractice extends Practice {
	readonly noun = $derived(this.item === null ? null : (NOUNS.get(this.item) ?? null));

	constructor(store: ProgressStore) {
		super(store, subject);
	}

	/** Answers with one of the three buttons. */
	choose(article: Article): void {
		this.submitTyped(article);
	}
}
