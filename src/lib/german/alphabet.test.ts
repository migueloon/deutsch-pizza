import { describe, expect, it } from 'vitest';
import { ALPHABET, matchLetter, normalizeHeard } from './alphabet';

describe('alphabet', () => {
	it('has the 26 letters plus ä, ö, ü and ß', () => {
		expect(ALPHABET).toHaveLength(30);
		expect(ALPHABET.map((letter) => letter.symbol).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZäöüß');
	});

	it('no accepted transcript stands for two letters', () => {
		const seen = new Map<string, string>();
		for (const letter of ALPHABET) {
			for (const heard of letter.heard) {
				expect(heard, `"${heard}" must be normalised`).toBe(normalizeHeard(heard));
				expect(seen.get(heard) ?? letter.symbol, `"${heard}"`).toBe(letter.symbol);
				seen.set(heard, letter.symbol);
			}
		}
	});

	it('matches letter names as a recogniser writes them', () => {
		expect(matchLetter('B')?.symbol).toBe('B');
		expect(matchLetter('Beh.')?.symbol).toBe('B');
		expect(matchLetter('Jott')?.symbol).toBe('J');
		expect(matchLetter('Ypsilon')?.symbol).toBe('Y');
		expect(matchLetter('A Umlaut')?.symbol).toBe('ä');
		expect(matchLetter('scharfes S')?.symbol).toBe('ß');
	});

	it('keeps a and ä apart', () => {
		expect(matchLetter('a')?.symbol).toBe('A');
		expect(matchLetter('ä')?.symbol).toBe('ä');
	});

	it('returns null for anything else', () => {
		expect(matchLetter('Haus')).toBeNull();
		expect(matchLetter('')).toBeNull();
	});
});
