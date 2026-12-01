/** Gender rules that follow from how a noun ends. */

export type Article = 'der' | 'die' | 'das';
export const ARTICLES: Article[] = ['der', 'die', 'das'];

export interface EndingRule {
	ending: string;
	article: Article;
	/** always: no common exceptions. mostly: a tendency worth knowing. */
	strength: 'always' | 'mostly';
}

/** Longer endings first, so "-ment" is found before "-ent". */
export const ENDING_RULES: EndingRule[] = [
	{ ending: 'schaft', article: 'die', strength: 'always' },
	{ ending: 'ismus', article: 'der', strength: 'always' },
	{ ending: 'chen', article: 'das', strength: 'always' },
	{ ending: 'heit', article: 'die', strength: 'always' },
	{ ending: 'keit', article: 'die', strength: 'always' },
	{ ending: 'ling', article: 'der', strength: 'always' },
	{ ending: 'ment', article: 'das', strength: 'always' },
	{ ending: 'ung', article: 'die', strength: 'always' },
	{ ending: 'ion', article: 'die', strength: 'always' },
	{ ending: 'tät', article: 'die', strength: 'always' },
	{ ending: 'ent', article: 'der', strength: 'always' },
	{ ending: 'ist', article: 'der', strength: 'always' },
	{ ending: 'ei', article: 'die', strength: 'always' },
	{ ending: 'ik', article: 'die', strength: 'always' },
	{ ending: 'in', article: 'die', strength: 'always' },
	{ ending: 'um', article: 'das', strength: 'always' },
	{ ending: 'ie', article: 'die', strength: 'mostly' },
	{ ending: 'ur', article: 'die', strength: 'mostly' },
	{ ending: 'e', article: 'die', strength: 'mostly' },
	{ ending: 'o', article: 'das', strength: 'mostly' }
];

/**
 * The ending rule a noun follows, or null. A rule is only reported when it
 * gives the right article: "der Baum" does not end in the "-um" of "das Museum".
 */
export function endingRule(word: string, article: Article): EndingRule | null {
	const lower = word.toLowerCase();
	for (const rule of ENDING_RULES) {
		if (rule.article !== article || !lower.endsWith(rule.ending)) continue;
		// Too short to be an ending ("das Ei"), or "-ee" rather than "-e" ("die Idee").
		if (lower.length < rule.ending.length + 3) continue;
		if (rule.ending === 'e' && lower.endsWith('ee')) continue;
		return rule;
	}
	return null;
}

export function describeRule(rule: EndingRule): string {
	if (rule.ending === 'in') return 'Female persons ending in -in are die';
	return rule.strength === 'always'
		? `-${rule.ending} is always ${rule.article}`
		: `Most nouns ending in -${rule.ending} are ${rule.article}`;
}
