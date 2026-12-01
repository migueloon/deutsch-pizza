/**
 * What the modules have in common, for everything that looks across them:
 * shared knowledge, the overview page. No UI and no state in here.
 */
import { toGerman } from '#lib/german/numbers.ts';
import type { ConceptRegistry } from '#lib/knowledge/knowledge.ts';
import type { PracticeSet } from '#lib/practice/practice.svelte.ts';
import { ARTICLES_MODULE, ARTICLE_SETS, NOUNS, nounConcepts } from './articles/sets.ts';
import { DATES_MODULE, DATE_SETS, dateConcepts, describeDateConcept } from './dates/sets.ts';
import { NUMBERS_MODULE, NUMBER_SETS, numberConcepts } from './numbers/sets.ts';
import { PRICES_MODULE, PRICE_SETS, amountConcepts, describeUnitConcept } from './prices/sets.ts';
import { TIME_MODULE, TIME_SETS, timeConcepts } from './time/sets.ts';
import { VOCABULARY_MODULE, VOCABULARY_SETS, wordConcepts } from './vocabulary/sets.ts';

export interface ModuleFacts {
	id: string;
	title: string;
	href: string;
	statsHref: string;
	/** Empty for modules that are not made of sets. */
	sets: PracticeSet[];
}

export const MODULE_FACTS: ModuleFacts[] = [
	{ id: NUMBERS_MODULE, title: 'Numbers', href: '/numbers', statsHref: '/numbers/stats', sets: NUMBER_SETS },
	{ id: TIME_MODULE, title: 'Time', href: '/time', statsHref: '/time/stats', sets: TIME_SETS },
	{ id: DATES_MODULE, title: 'Dates', href: '/dates', statsHref: '/dates/stats', sets: DATE_SETS },
	{ id: PRICES_MODULE, title: 'Prices and measures', href: '/prices', statsHref: '/prices/stats', sets: PRICE_SETS },
	{ id: VOCABULARY_MODULE, title: 'Vocabulary', href: '/vocabulary', statsHref: '/vocabulary/stats', sets: VOCABULARY_SETS },
	{ id: ARTICLES_MODULE, title: 'Der Die Das', href: '/articles', statsHref: '/articles/stats', sets: ARTICLE_SETS },
	{ id: 'subway', title: 'Subway', href: '/subway', statsHref: '/subway/stats', sets: [] }
];

/** Which concepts each module's items are about. Add new modules here. */
export const MODULE_CONCEPTS: ConceptRegistry = {
	[NUMBERS_MODULE]: numberConcepts,
	[TIME_MODULE]: timeConcepts,
	[ARTICLES_MODULE]: nounConcepts,
	[DATES_MODULE]: dateConcepts,
	[PRICES_MODULE]: amountConcepts,
	[VOCABULARY_MODULE]: wordConcepts
};

const TIME_CONCEPTS: Record<string, string> = {
	full: 'Full hours',
	half: 'Half hours',
	quarter: 'Quarter past and quarter to',
	five: 'Five-minute steps',
	minute: 'Odd minutes'
};

/** A concept in words, for the learner. */
export function describeConcept(concept: string): string {
	const at = concept.indexOf(':');
	const kind = concept.slice(0, at);
	const value = concept.slice(at + 1);
	if (kind === 'number') {
		const n = Number(value);
		return Number.isInteger(n) && n >= 0 && n <= 9999 ? `${value} · ${toGerman(n)}` : value;
	}
	if (kind === 'time') return TIME_CONCEPTS[value] ?? value;
	if (kind === 'noun') {
		const nouns = [...NOUNS.values()].filter((noun) => noun.word === value);
		return nouns.length > 0 ? nouns.map((noun) => noun.id).join(' / ') : value;
	}
	return describeDateConcept(kind, value) ?? describeUnitConcept(kind, value) ?? value;
}
