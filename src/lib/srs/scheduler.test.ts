import { describe, expect, it } from 'vitest';
import { SRS } from './config';
import { Session, applyGrade, gradeAnswer, newCardState, thinkTime } from './scheduler';
import type { CardState, Grade } from './types';

const NOW = new Date('2026-11-28T12:00:00Z');

/** Deterministic pseudo-random generator. */
function seeded(seed = 1) {
	let value = seed;
	return () => {
		value = (value * 16807) % 2147483647;
		return (value - 1) / 2147483646;
	};
}

function state(itemId: string, strength: number, seen = 3): CardState {
	return { ...newCardState('numbers', itemId, NOW), strength, seen, correct: seen };
}

function ids(from: number, to: number): string[] {
	return Array.from({ length: to - from + 1 }, (_, i) => String(from + i));
}

describe('thinkTime', () => {
	it('subtracts an allowance that grows with answer length', () => {
		const short = thinkTime(3000, 'voice', 3);
		const long = thinkTime(3000, 'voice', 16);
		expect(short).toBeGreaterThan(long);
		expect(thinkTime(100, 'typed', 10)).toBe(0);
		expect(thinkTime(2000, 'reveal', 10)).toBe(2000);
	});
});

describe('gradeAnswer', () => {
	it('grades by thinking time', () => {
		expect(gradeAnswer(true, SRS.fastBelowMs - 1)).toBe('fast');
		expect(gradeAnswer(true, SRS.fastBelowMs)).toBe('ok');
		expect(gradeAnswer(true, SRS.okBelowMs)).toBe('slow');
		expect(gradeAnswer(false, 0)).toBe('wrong');
	});
});

describe('applyGrade', () => {
	it('fast raises strength, slow lowers it, wrong drops it sharply', () => {
		const base = state('5', 4);
		expect(applyGrade(base, 'fast', 500, NOW).strength).toBe(5);
		expect(applyGrade(base, 'ok', 2000, NOW).strength).toBe(4);
		expect(applyGrade(base, 'slow', 5000, NOW).strength).toBe(3);
		expect(applyGrade(base, 'wrong', 0, NOW).strength).toBe(1);
	});

	it('keeps strength within bounds', () => {
		expect(applyGrade(state('5', SRS.maxStrength), 'fast', 500, NOW).strength).toBe(SRS.maxStrength);
		expect(applyGrade(state('5', 1), 'wrong', 0, NOW).strength).toBe(0);
	});

	it('counts answers and averages thinking time over correct ones only', () => {
		let s = newCardState('numbers', '5', NOW);
		s = applyGrade(s, 'ok', 2000, NOW);
		expect(s).toMatchObject({ seen: 1, correct: 1, wrong: 0, avgThinkMs: 2000 });
		s = applyGrade(s, 'fast', 1000, NOW);
		expect(s.avgThinkMs).toBe(1700);
		s = applyGrade(s, 'wrong', 9000, NOW);
		expect(s).toMatchObject({ seen: 3, correct: 2, wrong: 1, avgThinkMs: 1700 });
		expect(s.lastSeenAt).toBe(NOW.toISOString());
	});
});

describe('Session', () => {
	it('returns null when there is nothing to practise', () => {
		expect(new Session([], new Map(), seeded()).next()).toBeNull();
	});

	it('introduces every new item once before repeating when all answers are fast', () => {
		const session = new Session([ids(0, 20)], new Map(), seeded());
		const shown: string[] = [];
		for (let i = 0; i < 21; i++) {
			const id = session.next()!;
			shown.push(id);
			session.answer(id, 'fast', 1);
		}
		expect(new Set(shown).size).toBe(21);
	});

	it('brings a wrong answer back within a few cards, and a fast one much later', () => {
		const run = (grade: Grade) => {
			const session = new Session([ids(0, 20)], new Map(), seeded(7));
			const first = session.next()!;
			session.answer(first, grade, 0);
			for (let i = 1; i <= 40; i++) {
				const id = session.next()!;
				if (id === first) return i;
				session.answer(id, 'fast', 1);
			}
			return Infinity;
		};
		expect(run('wrong')).toBeLessThanOrEqual(SRS.gapWrong + SRS.gapWrongJitter);
		expect(run('slow')).toBeLessThanOrEqual(SRS.gapSlow + SRS.gapSlowJitter);
		expect(run('fast')).toBeGreaterThanOrEqual(SRS.gapFast);
	});

	it('starts a new session with the weakest known items', () => {
		const states = new Map([
			['3', state('3', 6)],
			['4', state('4', 0)],
			['5', state('5', 2)]
		]);
		// Known weak items come before new ones ('6'–'9' were never seen).
		const session = new Session([['3', '4', '5', '6', '7', '8', '9']], states, seeded());
		expect(session.next()).toBe('4');
	});

	it('never shows the same item twice in a row when there is another', () => {
		const session = new Session([['1', '2']], new Map(), seeded(3));
		let previous: string | null = null;
		for (let i = 0; i < 30; i++) {
			const id = session.next()!;
			expect(id).not.toBe(previous);
			previous = id;
			session.answer(id, 'wrong', 0);
		}
	});

	it('repeats a lone item rather than stopping', () => {
		const session = new Session([['1']], new Map(), seeded());
		expect(session.next()).toBe('1');
		session.answer('1', 'fast', 1);
		expect(session.next()).toBe('1');
	});

	it('draws new items from every group, not only the largest', () => {
		const session = new Session([ids(0, 20), ids(1000, 9999)], new Map(), seeded(11));
		let small = 0;
		for (let i = 0; i < 40; i++) {
			const id = session.next()!;
			if (Number(id) <= 20) small++;
			session.answer(id, 'fast', 1);
		}
		expect(small).toBeGreaterThan(8);
	});

	it('counts an item that is in two groups once', () => {
		expect(new Session([['10', '20'], ['10', '30']], new Map(), seeded()).size).toBe(3);
	});
});
