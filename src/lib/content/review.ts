/**
 * Everything German in the app that was written by hand, as one flat list,
 * so it can be checked on the /review page. A module adds its content here.
 */
import { TOPICS, TWINS } from '#lib/modules/articles/nouns.ts';
import { NOUNS } from '#lib/modules/articles/sets.ts';
import { MENU, type Category } from '#lib/modules/subway/menu.ts';
import { STEPS } from '#lib/modules/subway/script.ts';

export interface Reviewable {
	/** Stable across edits of the entry, so its review can be found again. */
	id: string;
	/** Module title. */
	module: string;
	/** What kind of thing it is: "Noun", "Menu item". */
	kind: string;
	topic: string;
	german: string;
	english: string;
	/** A rule, an explanation, accepted alternatives. */
	note: string;
	/** What the play button says. */
	speak: string;
}

function nouns(): Reviewable[] {
	const groups = [...TOPICS.map((topic) => ({ label: topic.label, entries: topic.nouns })), { label: 'Same word, two genders', entries: TWINS }];
	const seen = new Set<string>();
	return groups.flatMap((group) =>
		group.entries.flatMap((entry) => {
			const phrase = entry.split('|')[0];
			const noun = NOUNS.get(phrase);
			// "der See" is both in a topic and among the twins: list it once.
			if (!noun || seen.has(phrase)) return [];
			seen.add(phrase);
			return {
				id: `articles:${phrase}`,
				module: 'Der Die Das',
				kind: noun.trap ? 'Noun (trap)' : 'Noun',
				topic: group.label,
				german: phrase,
				// The twins carry their own meaning; NOUNS keeps only one per phrase.
				english: entry.split('|')[1],
				note: noun.rule,
				speak: phrase
			};
		})
	);
}

const CATEGORIES: Record<Category, string> = {
	sub: 'Sandwiches',
	bread: 'Bread',
	cheese: 'Cheese',
	veggie: 'Vegetables',
	sauce: 'Sauces',
	drink: 'Drinks',
	side: 'Sides'
};

function subway(): Reviewable[] {
	const menu = (Object.keys(MENU) as Category[]).flatMap((category) =>
		MENU[category].map((option) => ({
			id: `subway:menu:${category}:${option.id}`,
			module: 'Subway',
			kind: 'Menu item',
			topic: CATEGORIES[category],
			german: option.de,
			english: option.en,
			note: option.aliases.length > 0 ? `Also understood: ${option.aliases.join(', ')}` : '',
			speak: option.de
		}))
	);
	const round = { curveballs: new Set<never>(), done: new Set<never>(), wording: {} };
	const lines = Object.values(STEPS).flatMap((step) =>
		step.ask.flatMap((ask, index) => {
			let text = '';
			try {
				text = ask({}, round);
			} catch {
				// Needs a running order to be worded; not reviewable out of context.
			}
			if (text === '' || text.includes('undefined')) return [];
			return {
				id: `subway:line:${step.id}:${index}`,
				module: 'Subway',
				kind: 'Employee line',
				topic: 'Questions',
				german: text,
				english: '',
				note: `Step: ${step.id}`,
				speak: text
			};
		})
	);
	return [...menu, ...lines];
}

export function reviewables(): Reviewable[] {
	return [...nouns(), ...subway()];
}

/** Changes whenever the entry's content does, so an edited entry counts as unreviewed. */
export function contentHash(item: Reviewable): string {
	const text = `${item.german}|${item.english}|${item.note}`;
	let hash = 5381;
	for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
	return (hash >>> 0).toString(36);
}

export type ReviewStatus = 'ok' | 'flag';

/** The reviewer's verdict on one entry. */
export interface Review {
	/** contentHash of the entry when it was reviewed. */
	hash: string;
	status: ReviewStatus;
	/** What the German should be instead, if it is wrong. */
	correction: string;
	comment: string;
	at: string;
}

export type Reviews = Record<string, Review>;

/** The verdict that still applies: none if the entry changed since. */
export function reviewOf(item: Reviewable, reviews: Reviews): Review | null {
	const review = reviews[item.id];
	return review && review.hash === contentHash(item) ? review : null;
}

/** The flagged entries, in the form handed back to be applied to the source files. */
export function exportFlags(items: Reviewable[], reviews: Reviews) {
	const flagged = items.flatMap((item) => {
		const review = reviewOf(item, reviews);
		if (review?.status !== 'flag') return [];
		return {
			id: item.id,
			module: item.module,
			kind: item.kind,
			topic: item.topic,
			german: item.german,
			english: item.english,
			note: item.note,
			correction: review.correction,
			comment: review.comment
		};
	});
	const reviewed = items.filter((item) => reviewOf(item, reviews)).length;
	return { exportedAt: new Date().toISOString(), total: items.length, reviewed, flagged };
}
