import type { PracticeSet } from '#lib/practice/practice.svelte.ts';
import { NOTES, TOPICS, TWINS } from './nouns.ts';
import { describeRule, endingRule, type Article } from './rules.ts';

export const ARTICLES_MODULE = 'articles';

export interface Noun {
	/** Article and noun, "der Tisch": what is stored and what is said. */
	id: string;
	article: Article;
	word: string;
	english: string;
	/** Why it has this gender, if there is a reason to give. */
	rule: string;
	/** Follows an ending rule without exceptions. */
	strictRule: boolean;
	/** Looks like it should have another gender. */
	trap: boolean;
}

function parse(entry: string): Noun {
	const [phrase, english, extra = ''] = entry.split('|');
	const space = phrase.indexOf(' ');
	const article = phrase.slice(0, space) as Article;
	const word = phrase.slice(space + 1);
	const trap = extra.startsWith('!');
	const ending = endingRule(word, article);
	const rule = trap
		? extra.slice(1)
		: extra.startsWith('@')
			? NOTES[extra.slice(1)]
			: ending
				? describeRule(ending)
				: '';
	return {
		id: phrase,
		article,
		word,
		english,
		rule,
		strictRule: !trap && !extra && ending?.strength === 'always',
		trap
	};
}

const byTopic = TOPICS.map((topic) => ({ ...topic, nouns: topic.nouns.map(parse) }));
const twins = TWINS.map(parse);

/** Every noun, by id. A twin that is also in a topic ("der See") is one noun. */
export const NOUNS = new Map<string, Noun>(
	[...twins, ...byTopic.flatMap((topic) => topic.nouns)].map((noun) => [noun.id, noun])
);

/** A noun is one concept whatever is asked about it: its gender here, its meaning elsewhere. */
export const nounConcepts = (itemId: string): string[] => {
	const noun = NOUNS.get(itemId);
	return noun ? [`noun:${noun.word}`] : [];
};

function drill(id: string, label: string, description: string, nouns: Noun[]): PracticeSet {
	const ids = nouns.map((noun) => noun.id);
	return { id, label, description, kind: 'drill', items: () => [...ids] };
}

const all = [...NOUNS.values()];

export const ARTICLE_SETS: PracticeSet[] = [
	...byTopic.map(
		(topic): PracticeSet => ({
			id: topic.id,
			label: topic.label,
			description: topic.description,
			kind: 'range',
			items: () => topic.nouns.map((noun) => noun.id)
		})
	),
	drill('rules', 'Rule endings', '-ung, -heit, -chen …', all.filter((noun) => noun.strictRule)),
	drill('traps', 'Exceptions and traps', 'das Mädchen, der Käse …', all.filter((noun) => noun.trap)),
	drill('twins', 'Same word, two genders', 'der See / die See …', twins)
];

export const DEFAULT_ENABLED_SETS = ['essen', 'familie'];

/** Keeps only known set ids; falls back to the default if none remain. */
export function sanitizeEnabledSets(ids: readonly string[] | undefined): string[] {
	const wanted = ids ?? [];
	const valid = ARTICLE_SETS.filter((set) => wanted.includes(set.id)).map((set) => set.id);
	return valid.length > 0 ? valid : [...DEFAULT_ENABLED_SETS];
}
