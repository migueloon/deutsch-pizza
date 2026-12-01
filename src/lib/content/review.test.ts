import { describe, expect, it } from 'vitest';
import { contentHash, exportFlags, reviewOf, reviewables, type Reviews } from './review.ts';

describe('reviewables', () => {
	const items = reviewables();

	it('lists the nouns and the Subway content with unique ids', () => {
		expect(items.filter((item) => item.module === 'Der Die Das').length).toBeGreaterThan(400);
		expect(items.some((item) => item.kind === 'Menu item' && item.german === 'Vollkorn')).toBe(true);
		expect(items.some((item) => item.kind === 'Employee line')).toBe(true);
		expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
	});

	it('gives each twin its own meaning', () => {
		expect(items.find((item) => item.id === 'articles:die See')?.english).toBe('sea');
		expect(items.find((item) => item.id === 'articles:der See')?.english).toBe('lake');
	});

	it('has nothing empty or unfinished', () => {
		for (const item of items) {
			expect(item.german, item.id).not.toBe('');
			expect(item.german, item.id).not.toContain('undefined');
		}
	});
});

describe('reviews', () => {
	const [first, second] = reviewables();

	it('drops a verdict when the entry changed', () => {
		const reviews: Reviews = {
			[first.id]: { hash: contentHash(first), status: 'ok', correction: '', comment: '', at: '' }
		};
		expect(reviewOf(first, reviews)?.status).toBe('ok');
		expect(reviewOf({ ...first, english: 'something else' }, reviews)).toBeNull();
		expect(reviewOf(second, reviews)).toBeNull();
	});

	it('exports only what was flagged', () => {
		const reviews: Reviews = {
			[first.id]: { hash: contentHash(first), status: 'ok', correction: '', comment: '', at: '' },
			[second.id]: { hash: contentHash(second), status: 'flag', correction: 'das X', comment: 'wrong gender', at: '' }
		};
		const out = exportFlags([first, second], reviews);
		expect(out).toMatchObject({ total: 2, reviewed: 2 });
		expect(out.flagged).toEqual([
			expect.objectContaining({ id: second.id, correction: 'das X', comment: 'wrong gender' })
		]);
	});
});
