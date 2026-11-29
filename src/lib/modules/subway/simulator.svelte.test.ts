import { describe, expect, it, vi } from 'vitest';
import { LocalStorageProgressStore, type KeyValueStorage } from '#lib/storage/progress-store.ts';
import { priceOf, sayPrice, formatPrice, randomTicket, scoreRound, describeSeveral } from './order';
import { MENU } from './menu';
import { SUBWAY_MODULE, SubwaySimulator } from './simulator.svelte.ts';

function memoryStorage(): KeyValueStorage {
	const data = new Map<string, string>();
	return {
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => void data.set(key, value)
	};
}

function seeded(seed: number) {
	let value = seed;
	return () => {
		value = (value * 16807) % 2147483647;
		return (value - 1) / 2147483646;
	};
}

async function open(seed = 1, options: { ticket?: boolean; curveballs?: boolean } = {}) {
	const store = new LocalStorageProgressStore(memoryStorage());
	const sim = new SubwaySimulator(store, seeded(seed));
	await sim.load();
	if (options.ticket === false) await sim.setOption('ticket', false);
	if (options.curveballs) await sim.setOption('curveballs', true);
	return { sim, store };
}

/** Answers every question with the example answer until the round ends. */
function playThrough(sim: SubwaySimulator): number {
	let turns = 0;
	while (sim.phase === 'running') {
		expect(sim.answer(sim.exampleAnswer()), `"${sim.exampleAnswer()}" at step ${sim.step}`).toBe(true);
		expect(++turns).toBeLessThan(40);
	}
	return turns;
}

describe('prices', () => {
	it('are written and said the German way', () => {
		expect(formatPrice(949)).toBe('9,49 €');
		expect(formatPrice(1000)).toBe('10,00 €');
		expect(sayPrice(949)).toBe('neun Euro neunundvierzig');
		expect(sayPrice(1000)).toBe('zehn Euro');
		expect(sayPrice(105)).toBe('ein Euro fünf');
	});

	it('add up size, meal and extras', () => {
		expect(priceOf({ sub: 'ham' })).toBe(549);
		expect(priceOf({ sub: 'ham', size: '30', meal: true, doubleCheese: true, extraMeat: true })).toBe(549 + 350 + 350 + 80 + 200);
	});
});

describe('describeSeveral', () => {
	const all = MENU.veggie.map((item) => item.id);
	it('uses the shortest natural form', () => {
		expect(describeSeveral('veggie', all, 'kein Gemüse')).toBe('alles');
		expect(describeSeveral('veggie', all.filter((id) => id !== 'onion'), 'kein Gemüse')).toBe('alles außer Zwiebeln');
		expect(describeSeveral('veggie', ['lettuce', 'tomato', 'cucumber'], 'kein Gemüse')).toBe('Salat, Tomaten und Gurken');
		expect(describeSeveral('veggie', [], 'kein Gemüse')).toBe('kein Gemüse');
	});
});

describe('a round', () => {
	it('opens with a greeting and a ticket', async () => {
		const { sim } = await open();
		expect(sim.phase).toBe('idle');
		sim.start();
		expect(sim.phase).toBe('running');
		expect(sim.step).toBe('sub');
		expect(sim.ticket).not.toBeNull();
		expect(sim.lines).toHaveLength(1);
		expect(sim.lines[0].who).toBe('employee');
	});

	it('is perfect when every question gets the example answer — for many tickets', async () => {
		for (let seed = 1; seed <= 60; seed++) {
			const { sim, store } = await open(seed);
			sim.start();
			playThrough(sim);
			expect(sim.phase).toBe('done');
			const wrong = sim.result!.filter((line) => !line.ok);
			expect(wrong, `seed ${seed}: ${JSON.stringify(wrong)}`).toEqual([]);
			expect(sim.misunderstood).toBe(0);
			const attempts = await store.getAttempts(SUBWAY_MODULE);
			expect(attempts.find((a) => a.itemId === 'round')?.correct).toBe(true);
			expect(attempts.length).toBe(sim.result!.length + 1);
		}
	});

	it('is perfect with curveballs too, and every curveball comes up over many rounds', async () => {
		const seen = new Set<string>();
		for (let seed = 1; seed <= 120; seed++) {
			const { sim } = await open(seed, { curveballs: true });
			sim.start();
			while (sim.phase === 'running') {
				seen.add(sim.step!);
				expect(sim.answer(sim.exampleAnswer()), `seed ${seed}, step ${sim.step}`).toBe(true);
			}
			const wrong = sim.result!.filter((line) => !line.ok);
			expect(wrong, `seed ${seed}: ${JSON.stringify(wrong)}`).toEqual([]);
		}
		for (const step of ['soldOut', 'extraMeat', 'doubleCheese', 'points', 'cardFailed', 'receipt']) {
			expect(seen, step).toContain(step);
		}
	});

	it('asks drink and side only in a meal', async () => {
		for (let seed = 1; seed <= 30; seed++) {
			const { sim } = await open(seed);
			sim.start();
			const steps: string[] = [];
			while (sim.phase === 'running') {
				steps.push(sim.step!);
				sim.answer(sim.exampleAnswer());
			}
			expect(steps.includes('drink')).toBe(sim.ticket!.meal);
			expect(steps.includes('side')).toBe(sim.ticket!.meal);
			expect(steps.at(-1)).toBe('bye');
		}
	});

	it('marks what differs from the ticket', async () => {
		const { sim } = await open(3);
		sim.start();
		const other = sim.ticket!.bread === 'sesame' ? 'Vollkorn' : 'Sesam';
		while (sim.phase === 'running') {
			sim.answer(sim.step === 'bread' ? other : sim.exampleAnswer());
		}
		const wrong = sim.result!.filter((line) => !line.ok);
		expect(wrong.map((line) => line.field)).toEqual(['bread']);
		expect(wrong[0].got).toBe(other);
	});

	it('does not understand nonsense, asks again and counts it', async () => {
		const { sim } = await open();
		sim.start();
		expect(sim.answer('Blablabla')).toBe(false);
		expect(sim.step).toBe('sub');
		expect(sim.misunderstood).toBe(1);
		expect(sim.lines.at(-1)!.text).toMatch(/nicht verstanden/);
		expect(sim.answer('')).toBe(false);
		expect(sim.misunderstood).toBe(1);
	});

	it('takes sandwich, size and bread in one sentence and skips those questions', async () => {
		const { sim } = await open();
		sim.start();
		sim.answer('Ich hätte gern ein Footlong Chicken Teriyaki auf Vollkornbrot, bitte.');
		expect(sim.order).toMatchObject({ sub: 'chicken-teriyaki', size: '30', bread: 'wholegrain' });
		expect(sim.step).toBe('cheese');
	});

	it('takes the drink and side with the meal answer', async () => {
		const { sim } = await open();
		sim.start();
		while (sim.step !== 'meal') sim.answer(sim.exampleAnswer());
		sim.answer('Ja, mit einer Cola und einem Cookie.');
		expect(sim.order).toMatchObject({ meal: true, drink: 'cola', side: 'cookie' });
		expect(sim.step).toBe('where');
	});

	it('repeats on "Wie bitte?" and lists the options on "Was gibt es?"', async () => {
		const { sim } = await open();
		sim.start();
		sim.answer('Ein Tuna, bitte. Fünfzehn Zentimeter.');
		expect(sim.step).toBe('bread');
		const question = sim.lines.at(-1)!.text;
		expect(sim.answer('Wie bitte?')).toBe(true);
		expect(question).toContain(sim.lines.at(-1)!.text);
		expect(sim.answer('Was gibt es?')).toBe(true);
		expect(sim.lines.at(-1)!.text).toBe('Wir haben Italian, Vollkorn, Cheese Oregano, Honey Oat und Sesam.');
		expect(sim.step).toBe('bread');
		expect(sim.helpUsed).toBe(1);
		expect(sim.misunderstood).toBe(0);
	});

	it('gives an example answer as a hint and counts it', async () => {
		const { sim } = await open();
		sim.start();
		sim.showHint();
		expect(sim.hint).toBe(sim.exampleAnswer());
		expect(sim.helpUsed).toBe(1);
		sim.answer(sim.hint);
		expect(sim.hint).toBe('');
	});

	it('uses the guess it understands among speech alternatives', async () => {
		const { sim } = await open();
		sim.start();
		const used = vi.fn();
		sim.onvoiceused = used;
		sim.handleSpeech(['ein Tuner bitte', 'ein Tuna bitte'], false);
		expect(sim.step).toBe('sub');
		sim.handleSpeech(['ein Tuner bitte', 'ein Tuna bitte'], true);
		expect(sim.order.sub).toBe('tuna');
		expect(used).toHaveBeenCalledOnce();
	});

	it('speaks every employee line', async () => {
		const { sim } = await open();
		const said: string[] = [];
		sim.onsay = (text) => said.push(text);
		sim.start();
		playThrough(sim);
		expect(said).toEqual(sim.lines.filter((line) => line.who === 'employee').map((line) => line.text));
		expect(said.some((text) => /Euro/.test(text))).toBe(true);
	});
});

describe('free order', () => {
	it('has no ticket, no result and saves nothing', async () => {
		const { sim, store } = await open(1, { ticket: false });
		const finished = vi.fn();
		sim.onfinish = finished;
		sim.start();
		expect(sim.ticket).toBeNull();
		playThrough(sim);
		expect(sim.result).toBeNull();
		expect(finished).toHaveBeenCalledWith(null);
		expect(await store.getAttempts(SUBWAY_MODULE)).toEqual([]);
		expect(sim.order.payment).toBe('card');
	});
});

describe('the sold-out curveball', () => {
	it('accepts any other bread, but not the sold-out one', async () => {
		const ticket = randomTicket(seeded(5));
		const order = { bread: ticket.bread === 'sesame' ? 'italian' : 'sesame' };
		expect(scoreRound(ticket, order, ticket.bread).find((line) => line.field === 'bread')?.ok).toBe(true);
		expect(scoreRound(ticket, { bread: ticket.bread }, ticket.bread).find((line) => line.field === 'bread')?.ok).toBe(false);
		expect(scoreRound(ticket, order).find((line) => line.field === 'bread')?.ok).toBe(false);
	});
});

describe('settings', () => {
	it('are remembered', async () => {
		const storage = memoryStorage();
		const first = new SubwaySimulator(new LocalStorageProgressStore(storage));
		await first.load();
		expect(first.options).toEqual({ ticket: true, curveballs: false, voice: true, text: true });
		await first.setOption('curveballs', true);
		await first.setOption('text', false);
		const second = new SubwaySimulator(new LocalStorageProgressStore(storage));
		await second.load();
		expect(second.options).toEqual({ ticket: true, curveballs: true, voice: true, text: false });
	});
});
