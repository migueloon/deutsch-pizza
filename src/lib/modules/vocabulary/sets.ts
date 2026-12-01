import { normalize } from '#lib/german/numbers.ts';
import { TOPICS } from '#lib/modules/articles/nouns.ts';
import type { PracticeSet } from '#lib/practice/practice.svelte.ts';
import { WORD_GROUPS } from './words.ts';

export const VOCABULARY_MODULE = 'vocabulary';

/** r: read the German, choose the meaning. p: see the meaning, give the German. */
export type Direction = 'r' | 'p';
export const DIRECTIONS: Direction[] = ['r', 'p'];

export interface Word {
	/** The German as shown, with its article if it is a noun: "der Tisch", "gehen". */
	id: string;
	german: string;
	/** Without the article: "Tisch". The same as `german` for other words. */
	bare: string;
	english: string;
	/** The set it belongs to. */
	group: string;
	noun: boolean;
}

function parse(entry: string, group: string): Word {
	const [german, english] = entry.split('|');
	const article = /^(der|die|das) /.exec(german);
	return {
		id: german,
		german,
		bare: article ? german.slice(4) : german,
		english,
		group,
		noun: article !== null && group !== 'laender'
	};
}

const groups = [
	...WORD_GROUPS.map((group) => ({ ...group, kind: 'range' as const, entries: group.words })),
	...TOPICS.map((topic) => ({ ...topic, kind: 'drill' as const, entries: topic.nouns }))
].map((group) => ({ ...group, words: group.entries.map((entry) => parse(entry, group.id)) }));

/** Every word by id. A word listed in two groups ("der Januar") belongs to the first. */
export const WORDS = new Map<string, Word>();
for (const group of groups) {
	for (const word of group.words) if (!WORDS.has(word.id)) WORDS.set(word.id, word);
}

/** Item ids: "r:der Tisch", "p:der Tisch". */
export function parseItem(itemId: string): { direction: Direction; word: Word } | null {
	const word = WORDS.get(itemId.slice(2));
	const direction = itemId.charAt(0) as Direction;
	return word && DIRECTIONS.includes(direction) ? { direction, word } : null;
}

export const VOCABULARY_SETS: PracticeSet[] = groups.map((group) => ({
	id: group.id,
	label: group.label,
	description: group.description,
	kind: group.kind,
	items: () => group.words.flatMap((word) => DIRECTIONS.map((direction) => `${direction}:${word.id}`))
}));

export const DEFAULT_ENABLED_SETS = ['kleine', 'verben'];

export function sanitizeEnabledSets(ids: readonly string[] | undefined): string[] {
	const valid = VOCABULARY_SETS.filter((set) => ids?.includes(set.id)).map((set) => set.id);
	return valid.length > 0 ? valid : [...DEFAULT_ENABLED_SETS];
}

/** The same tag as in Der Die Das for nouns, so the two modules know about each other. */
export function wordConcepts(itemId: string): string[] {
	const item = parseItem(itemId);
	if (!item) return [];
	return [item.word.noun ? `noun:${item.word.bare}` : `word:${item.word.german}`];
}

const byEnglish = new Map<string, Word[]>();
for (const word of WORDS.values()) {
	byEnglish.set(word.english, [...(byEnglish.get(word.english) ?? []), word]);
}

/** The words with this meaning: usually one, more where there are synonyms. */
export function wordsMeaning(english: string): Word[] {
	return byEnglish.get(english) ?? [];
}

/** The ways a word may be written or said, normalised: with and without its article. */
export function formsOf(word: Word): string[] {
	return [...new Set([normalize(word.german), normalize(word.bare)])];
}

const allForms = new Set([...WORDS.values()].flatMap(formsOf));

/** True if the text is some word of the vocabulary, whichever. */
export function isKnownWord(flat: string): boolean {
	return allForms.has(flat);
}

/** Three other meanings from the same group to choose between, plus the right one, shuffled. */
export function choicesFor(word: Word, random: () => number = Math.random): string[] {
	const others = [...new Set([...WORDS.values()].filter((other) => other.group === word.group).map((other) => other.english))]
		.filter((english) => english !== word.english);
	const picked: string[] = [];
	while (picked.length < 3 && others.length > 0) {
		picked.push(others.splice(Math.floor(random() * others.length), 1)[0]);
	}
	const choices = [...picked, word.english];
	for (let i = choices.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[choices[i], choices[j]] = [choices[j], choices[i]];
	}
	return choices;
}
