/**
 * What the learner knows, across modules. Every item is tagged with the
 * concepts it is about ("number:17", "noun:Tisch"); the tags are computed
 * from item ids, never stored. Two modules that practise the same concept
 * can then learn from each other's progress.
 */
import type { CardState } from '#lib/srs/types.ts';
import type { ProgressStore } from '#lib/storage/progress-store.ts';

/** The concepts an item of one module is about. */
export type Concepts = (itemId: string) => string[];
/** The concept function of each module, by module id. */
export type ConceptRegistry = Record<string, Concepts | undefined>;

export interface ConceptKnowledge {
	concept: string;
	/** Mean strength of the practised cards about this concept. */
	strength: number;
	seen: number;
	correct: number;
	/** Modules in which it was practised. */
	modules: string[];
}

/** Sums up, per concept, the practised cards of every module. */
export function conceptKnowledge(
	states: readonly CardState[],
	registry: ConceptRegistry
): Map<string, ConceptKnowledge> {
	const sums = new Map<string, { strength: number; cards: number; seen: number; correct: number; modules: Set<string> }>();
	for (const state of states) {
		if (state.seen === 0) continue;
		for (const concept of registry[state.module]?.(state.itemId) ?? []) {
			let sum = sums.get(concept);
			if (!sum) sums.set(concept, (sum = { strength: 0, cards: 0, seen: 0, correct: 0, modules: new Set() }));
			sum.strength += state.strength;
			sum.cards += 1;
			sum.seen += state.seen;
			sum.correct += state.correct;
			sum.modules.add(state.module);
		}
	}
	return new Map(
		[...sums].map(([concept, sum]) => [
			concept,
			{
				concept,
				strength: sum.strength / sum.cards,
				seen: sum.seen,
				correct: sum.correct,
				modules: [...sum.modules].sort()
			}
		])
	);
}

/**
 * How familiar each item of one module already is from the other modules:
 * the mean strength of its concepts there. Undefined if the other modules
 * know nothing about this module's concepts.
 */
export function familiarityFrom(
	others: readonly CardState[],
	registry: ConceptRegistry,
	own: Concepts | undefined
): ((itemId: string) => number) | undefined {
	if (!own) return undefined;
	const known = conceptKnowledge(others, registry);
	if (known.size === 0) return undefined;
	return (itemId) => {
		const strengths = own(itemId).flatMap((concept) => known.get(concept)?.strength ?? []);
		return strengths.length === 0 ? 0 : strengths.reduce((sum, value) => sum + value, 0) / strengths.length;
	};
}

/** The concepts that most need work: lowest strength first, then most misses. */
export function weakestConcepts(knowledge: Map<string, ConceptKnowledge>, limit = 12): ConceptKnowledge[] {
	return [...knowledge.values()]
		.filter((item) => item.seen > item.correct)
		.sort((a, b) => a.strength - b.strength || b.seen - b.correct - (a.seen - a.correct))
		.slice(0, limit);
}

/**
 * After a miss: the cards about the same concept in other modules lose one
 * point of strength, so the concept comes back there too. Only for items
 * about a single concept, and at most once a day per card. Correct answers
 * never carry over: saying a number and hearing it are different skills.
 * Returns how many cards were lowered.
 */
export async function nudgeOthers(
	store: ProgressStore,
	registry: ConceptRegistry,
	module: string,
	itemId: string,
	now: Date
): Promise<number> {
	const concepts = registry[module]?.(itemId) ?? [];
	if (concepts.length !== 1) return 0;
	const [concept] = concepts;
	const today = now.toISOString().slice(0, 10);
	let lowered = 0;
	for (const state of await store.getAllCardStates()) {
		if (state.module === module || state.seen === 0 || state.strength === 0) continue;
		if (state.nudgedAt?.slice(0, 10) === today) continue;
		if (!registry[state.module]?.(state.itemId).includes(concept)) continue;
		await store.putCardState({ ...state, strength: state.strength - 1, nudgedAt: now.toISOString() });
		lowered += 1;
	}
	return lowered;
}
