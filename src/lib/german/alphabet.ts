/**
 * The German alphabet: letter names, and what speech recognition may return
 * when a letter name is spoken on its own.
 */

export interface Letter {
	/** The letter as shown: uppercase A–Z, and ä ö ü ß in lowercase as on a worksheet. */
	symbol: string;
	/** How the name sounds, for the learner. */
	name: string;
	/**
	 * Transcripts accepted for this letter, already normalised (see `normalizeHeard`).
	 * A first guess; the recognition test page shows what is really heard.
	 */
	heard: string[];
}

export const ALPHABET: Letter[] = [
	{ symbol: 'A', name: 'ah', heard: ['a', 'ah', 'aa'] },
	{ symbol: 'B', name: 'beh', heard: ['b', 'be', 'beh', 'bee'] },
	{ symbol: 'C', name: 'tseh', heard: ['c', 'ce', 'zeh', 'tse', 'tseh', 'zee'] },
	{ symbol: 'D', name: 'deh', heard: ['d', 'de', 'deh', 'dee'] },
	{ symbol: 'E', name: 'eh', heard: ['e', 'eh', 'ee'] },
	{ symbol: 'F', name: 'eff', heard: ['f', 'ef', 'eff'] },
	{ symbol: 'G', name: 'geh', heard: ['g', 'ge', 'geh', 'gee'] },
	{ symbol: 'H', name: 'hah', heard: ['h', 'ha', 'hah'] },
	{ symbol: 'I', name: 'ih', heard: ['i', 'ih', 'ie'] },
	{ symbol: 'J', name: 'jott', heard: ['j', 'jot', 'jott'] },
	{ symbol: 'K', name: 'kah', heard: ['k', 'ka', 'kah'] },
	{ symbol: 'L', name: 'ell', heard: ['l', 'el', 'ell'] },
	{ symbol: 'M', name: 'emm', heard: ['m', 'em', 'emm'] },
	{ symbol: 'N', name: 'enn', heard: ['n', 'en', 'enn'] },
	{ symbol: 'O', name: 'oh', heard: ['o', 'oh'] },
	{ symbol: 'P', name: 'peh', heard: ['p', 'pe', 'peh', 'pee'] },
	{ symbol: 'Q', name: 'kuh', heard: ['q', 'ku', 'kuh', 'qu'] },
	{ symbol: 'R', name: 'err', heard: ['r', 'er', 'err'] },
	{ symbol: 'S', name: 'ess', heard: ['s', 'es', 'ess'] },
	{ symbol: 'T', name: 'teh', heard: ['t', 'te', 'teh', 'tee'] },
	{ symbol: 'U', name: 'uh', heard: ['u', 'uh'] },
	{ symbol: 'V', name: 'fau', heard: ['v', 'vau', 'fau', 'pfau'] },
	{ symbol: 'W', name: 'weh', heard: ['w', 'we', 'weh'] },
	{ symbol: 'X', name: 'iks', heard: ['x', 'ix', 'iks'] },
	{ symbol: 'Y', name: 'üpsilon', heard: ['y', 'ypsilon', 'üpsilon'] },
	{ symbol: 'Z', name: 'tsett', heard: ['z', 'zet', 'zett', 'tsett'] },
	{ symbol: 'ä', name: 'ä (a-Umlaut)', heard: ['ä', 'äh', 'a umlaut'] },
	{ symbol: 'ö', name: 'ö (o-Umlaut)', heard: ['ö', 'öh', 'o umlaut'] },
	{ symbol: 'ü', name: 'ü (u-Umlaut)', heard: ['ü', 'üh', 'u umlaut'] },
	{ symbol: 'ß', name: 'Eszett', heard: ['ß', 'eszett', 'es zett', 'sz', 'scharfes s'] }
];

/**
 * Lowercases a transcript and removes punctuation, keeping umlauts and ß
 * (unlike number matching, "a" and "ä" must stay different here).
 */
export function normalizeHeard(transcript: string): string {
	return transcript
		.normalize('NFC')
		.toLowerCase()
		.replace(/[^a-zäöüß ]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

let lookup: Map<string, Letter> | null = null;

/** The letter a transcript stands for, or null if it is not a known letter name. */
export function matchLetter(transcript: string): Letter | null {
	if (!lookup) {
		lookup = new Map();
		for (const letter of ALPHABET) {
			for (const heard of letter.heard) lookup.set(heard, letter);
		}
	}
	return lookup.get(normalizeHeard(transcript)) ?? null;
}
