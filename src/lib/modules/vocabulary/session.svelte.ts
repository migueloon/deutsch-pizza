import { normalize } from '#lib/german/numbers.ts';
import { Practice, type Subject, type Verdict } from '#lib/practice/practice.svelte.ts';
import { SRS } from '#lib/srs/config.ts';
import type { ProgressStore } from '#lib/storage/progress-store.ts';
import {
	VOCABULARY_MODULE,
	VOCABULARY_SETS,
	choicesFor,
	formsOf,
	isKnownWord,
	parseItem,
	sanitizeEnabledSets,
	wordConcepts,
	wordsMeaning,
	type Direction
} from './sets.ts';

/** The option that switches each direction on. */
const OPTION: Record<Direction, string> = { r: 'recognise', p: 'produce' };

function judge(itemId: string, text: string, spoken: boolean): Verdict {
	const item = parseItem(itemId);
	if (!item) return 'noise';
	if (item.direction === 'r') {
		// Answered by tapping a meaning; speech has no part in it.
		if (spoken) return 'noise';
		return text === item.word.english ? 'correct' : 'wrong';
	}
	const flat = normalize(text);
	// Synonyms count: any word with this meaning, with or without its article.
	const accepted = wordsMeaning(item.word.english);
	if (accepted.some((word) => formsOf(word).includes(flat))) return 'correct';
	if (!spoken) return 'wrong';
	// "äh, der Tisch": the whole word, article included, at the end of what was heard.
	if (accepted.some((word) => flat.endsWith(normalize(word.german)))) return 'correct';
	// Another word of the vocabulary is a wrong answer; anything else was not an answer.
	return isKnownWord(flat) ? 'wrong' : 'noise';
}

const subject: Subject = {
	module: VOCABULARY_MODULE,
	sets: VOCABULARY_SETS,
	sanitizeSets: sanitizeEnabledSets,
	concepts: wordConcepts,
	judge,
	answerLength: (itemId) => {
		const item = parseItem(itemId);
		return item?.direction === 'p' ? item.word.bare.length : 0;
	},
	// Reading four meanings, or recalling a word, takes longer than reading a number.
	thresholds: SRS.time,
	options: { recognise: true, produce: true }
};

/** Practising vocabulary in two directions: choosing a meaning, and giving the German word. */
export class VocabularyPractice extends Practice {
	private readonly parsed = $derived(this.item === null ? null : parseItem(this.item));
	readonly word = $derived(this.parsed?.word ?? null);
	readonly direction = $derived<Direction | null>(this.parsed?.direction ?? null);
	/** The meanings to choose between, when a meaning is asked for. */
	choices = $state<string[]>([]);
	/** Every German word accepted for the current meaning. */
	readonly accepted = $derived(this.word === null ? [] : wordsMeaning(this.word.english));

	private readonly random: () => number;

	constructor(store: ProgressStore, random: () => number = Math.random) {
		super(store, subject);
		this.random = random;
	}

	/** Answers with one of the meanings. */
	choose(english: string): void {
		this.submitTyped(english);
	}

	/** Switches a direction on or off. One always stays on. */
	override async setOption(key: string, value: boolean): Promise<void> {
		const others = Object.values(OPTION).filter((option) => option !== key && this.options[option]);
		if (!value && others.length === 0) return;
		await super.setOption(key, value);
		this.restart();
	}

	protected override accepts(itemId: string): boolean {
		const direction = itemId.charAt(0) as Direction;
		if (!this.options[OPTION[direction]]) return false;
		// A word is asked for in German only once its meaning has been met,
		// unless meanings are not being practised at all.
		if (direction === 'p' && this.options.recognise) {
			return this.wasSeen(itemId) || this.wasSeen(`r:${itemId.slice(2)}`);
		}
		return true;
	}

	/** A meaning answered right: from now on the word can be asked for in German. */
	protected override afterGrade(itemId: string, correct: boolean): void {
		if (correct && itemId.startsWith('r:') && this.options.produce) this.offer(`p:${itemId.slice(2)}`);
	}

	protected override prepare(itemId: string): void {
		const item = parseItem(itemId);
		this.choices = item?.direction === 'r' ? choicesFor(item.word, this.random) : [];
	}
}
