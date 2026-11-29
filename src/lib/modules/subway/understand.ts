/**
 * Understanding a customer's answer. Pure functions: text in, meaning out.
 * Nothing here knows about the order of the conversation.
 */
import { parseNumber } from '#lib/german/numbers.ts';
import type { Option } from './menu';

/**
 * Lowercase words separated by single spaces, with ß → ss and umlauts → ae/oe/ue,
 * other accents removed (jalapeños → jalapenos) and punctuation dropped.
 */
export function normalize(text: string): string {
	return text
		.toLowerCase()
		.replaceAll('ß', 'ss')
		.replaceAll('ä', 'ae')
		.replaceAll('ö', 'oe')
		.replaceAll('ü', 'ue')
		.replaceAll('&', ' und ')
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

/** Whether `phrase` occurs in `text` as whole words. Both must be normalised. */
function hasPhrase(text: string, phrase: string): boolean {
	return ` ${text} `.includes(` ${phrase} `);
}

function hasAny(text: string, phrases: string[]): boolean {
	return phrases.some((phrase) => hasPhrase(text, normalize(phrase)));
}

export interface Found {
	/** Ids of the options named, in the order they were said. */
	ids: string[];
	/** The text with those names removed, for reading further meaning from it. */
	rest: string;
}

/**
 * Finds the options named in a text. Longer names win, so "honey mustard" is
 * not also read as "mustard", and each word is used once.
 */
export function findOptions(text: string, options: Option[]): Found {
	let rest = ` ${normalize(text)} `;
	const names = options
		.flatMap((item) => [item.de, ...item.aliases].map((name) => ({ id: item.id, name: normalize(name) })))
		.filter((entry) => entry.name !== '')
		.sort((a, b) => b.name.length - a.name.length);

	const hits: { id: string; at: number }[] = [];
	for (const { id, name } of names) {
		let at = rest.indexOf(` ${name} `);
		while (at !== -1) {
			hits.push({ id, at });
			// Blank the words out, keeping positions, so they cannot match again.
			rest = rest.slice(0, at + 1) + '_'.repeat(name.length) + rest.slice(at + 1 + name.length);
			at = rest.indexOf(` ${name} `);
		}
	}
	hits.sort((a, b) => a.at - b.at);
	const ids: string[] = [];
	for (const hit of hits) if (!ids.includes(hit.id)) ids.push(hit.id);
	return { ids, rest: rest.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim() };
}

/** "Wie bitte?" asks for a repeat; "Was gibt es?" asks what there is. */
export function parseRequest(text: string): 'repeat' | 'options' | null {
	const said = normalize(text);
	if (
		hasAny(said, [
			'wie bitte',
			'noch einmal',
			'nochmal',
			'noch mal',
			'wiederholen',
			'entschuldigung',
			'was haben sie gesagt',
			'ich habe sie nicht verstanden',
			'ich verstehe nicht',
			'langsamer'
		])
	) {
		return 'repeat';
	}
	// "Welche Soßen haben Sie?", "Was für Brot gibt es?"
	if (/\b(was|welche[rsn]?)\b.*\b(gibt es|gibts|haben sie|habt ihr|hast du)\b/.test(said)) {
		return 'options';
	}
	if (
		hasAny(said, [
			'was gibt es',
			'was gibts',
			'was haben sie',
			'was habt ihr',
			'was hast du',
			'welche gibt es',
			'welches gibt es',
			'welche haben sie',
			'welche habt ihr',
			'was kann ich',
			'welche optionen',
			'was fuer'
		])
	) {
		return 'options';
	}
	return null;
}

const NO = ['nein', 'nee', 'ne', 'noe', 'nicht', 'kein', 'keine', 'keinen', 'ohne', 'lieber nicht', 'auf keinen fall'];
const YES = [
	'ja', 'jo', 'jawohl', 'jep', 'gerne', 'gern', 'bitte', 'klar', 'natuerlich', 'sicher',
	'okay', 'ok', 'auf jeden fall', 'unbedingt', 'genau', 'in ordnung', 'kein problem', 'passt', 'super'
];

/**
 * Yes or no, with extra words that mean yes or no for a particular question
 * ("getoastet", "zum Mitnehmen"). A bare "danke" declines, as it does in German.
 */
export function parseYesNo(
	text: string,
	extra: { yes?: string[]; no?: string[] } = {}
): boolean | null {
	const said = normalize(text);
	if (said === '') return null;
	if (hasAny(said, extra.no ?? [])) return false;
	// "kein Problem" agrees, although it contains "kein".
	if (hasPhrase(said, 'kein problem')) return true;
	if (hasAny(said, NO)) return false;
	if (hasAny(said, [...YES, ...(extra.yes ?? [])])) return true;
	if (hasPhrase(said, 'danke')) return false;
	return null;
}

const EXCEPT = ['ausser', 'ohne', 'kein', 'keine', 'keinen', 'aber nicht', 'bis auf', 'nicht'];
const EVERYTHING = ['alles', 'alle', 'allem', 'komplett', 'einmal alles', 'das ganze'];
const NOTHING = ['nichts', 'gar nichts', 'ohne alles'];

/**
 * Several options at once, for vegetables and sauces:
 *
 *   "Salat, Tomaten und Gurken"      those three
 *   "alles"                          everything
 *   "alles außer Zwiebeln"           everything but onions
 *   "ohne Oliven"                    everything but olives
 *   "Salat und Tomaten, keine Gurken" lettuce and tomatoes
 *   "nichts" / "keine Soße"          nothing
 *
 * Returns null if the text names no option and none of these forms.
 */
export function parseSeveral(text: string, options: Option[]): string[] | null {
	const said = normalize(text);
	if (said === '') return null;
	const all = options.map((item) => item.id);

	// Split at the first word that starts an exclusion.
	let cut = -1;
	for (const word of EXCEPT) {
		const at = ` ${said} `.indexOf(` ${word} `);
		if (at !== -1 && (cut === -1 || at < cut)) cut = at;
	}
	const wanted = findOptions(cut === -1 ? said : said.slice(0, cut), options);
	const unwanted = cut === -1 ? { ids: [], rest: '' } : findOptions(said.slice(cut), options);

	if (hasAny(said, NOTHING)) return [];
	if (hasAny(wanted.rest, EVERYTHING)) return all.filter((id) => !unwanted.ids.includes(id));
	if (wanted.ids.length > 0) return wanted.ids.filter((id) => !unwanted.ids.includes(id));
	if (unwanted.ids.length > 0) return all.filter((id) => !unwanted.ids.includes(id));
	// "kein Gemüse", "keine Soße", "ohne": an exclusion that names no option.
	if (cut !== -1) return [];
	return null;
}

export type Size = '15' | '30';

export function parseSize(text: string): Size | null {
	const said = normalize(text);
	const words = said.split(' ');
	const numbers = words.map((word) => parseNumber(word));
	if (numbers.includes(30) || hasAny(said, ['footlong', 'foot long', 'futlong', 'gross', 'grosses', 'grosse', 'grossen', 'lang', 'langes', 'ganzes', 'ganze'])) {
		return '30';
	}
	if (numbers.includes(15) || hasAny(said, ['klein', 'kleines', 'kleine', 'kleinen', 'halbes', 'halbe', 'kurz', 'kurzes', 'six inch'])) {
		return '15';
	}
	return null;
}

export type Where = 'here' | 'togo';

export function parseWhere(text: string): Where | null {
	const said = normalize(text);
	if (hasAny(said, ['mitnehmen', 'mit nehmen', 'to go', 'togo', 'zum mitnehmen', 'einpacken'])) return 'togo';
	if (hasAny(said, ['hier', 'hier essen', 'zum hier essen', 'vor ort'])) return 'here';
	return null;
}

export type Payment = 'card' | 'cash';

export function parsePayment(text: string): Payment | null {
	const said = normalize(text);
	if (hasAny(said, ['karte', 'ec', 'ec karte', 'kreditkarte', 'kartenzahlung', 'kontaktlos', 'handy', 'apple pay', 'google pay'])) return 'card';
	if (hasAny(said, ['bar', 'bargeld', 'cash'])) return 'cash';
	return null;
}
