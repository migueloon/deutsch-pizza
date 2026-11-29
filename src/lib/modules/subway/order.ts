/** An order, the ticket that says what to order, the price, and the comparison of the two. */
import { toGerman } from '#lib/german/numbers.ts';
import {
	DOUBLE_CHEESE_EXTRA,
	EXTRA_MEAT_EXTRA,
	FOOTLONG_EXTRA,
	MEAL_EXTRA,
	MENU,
	SUB_PRICES,
	findOption,
	type Category
} from './menu';
import type { Payment, Size, Where } from './understand';

/** Everything decided during the conversation. A field is undefined until it was answered. */
export interface Order {
	sub?: string;
	size?: Size;
	bread?: string;
	cheese?: string;
	toasted?: boolean;
	veggies?: string[];
	sauces?: string[];
	seasoning?: boolean;
	meal?: boolean;
	drink?: string;
	side?: string;
	where?: Where;
	/** Whether "anything else?" was answered with "that's all". */
	finished?: boolean;
	payment?: Payment;
	// Answers to things the employee may ask on their own initiative.
	extraMeat?: boolean;
	doubleCheese?: boolean;
	points?: boolean;
	receipt?: boolean;
}

export type Field = keyof Order;

/** What the learner is asked to order. */
export interface Ticket {
	sub: string;
	size: Size;
	bread: string;
	cheese: string;
	toasted: boolean;
	veggies: string[];
	sauces: string[];
	seasoning: boolean;
	meal: boolean;
	drink?: string;
	side?: string;
	where: Where;
	payment: Payment;
	/** Whether to accept extras (more meat, double cheese) if they are offered. */
	extras: boolean;
	/** Whether to take the receipt if it is offered. */
	receipt: boolean;
}

type Random = () => number;

function pick<T>(items: T[], random: Random): T {
	return items[Math.floor(random() * items.length)];
}

/** `count` different items, in menu order. */
function sample<T>(items: T[], count: number, random: Random): T[] {
	const pool = [...items];
	const chosen = new Set<T>();
	while (chosen.size < count && pool.length > 0) {
		chosen.add(pool.splice(Math.floor(random() * pool.length), 1)[0]);
	}
	return items.filter((item) => chosen.has(item));
}

const ids = (category: Category) => MENU[category].map((item) => item.id);

export function randomTicket(random: Random = Math.random): Ticket {
	const veggies = ids('veggie');
	const roll = random();
	const meal = random() < 0.5;
	return {
		sub: pick(ids('sub'), random),
		size: random() < 0.5 ? '15' : '30',
		bread: pick(ids('bread'), random),
		cheese: pick(ids('cheese'), random),
		toasted: random() < 0.6,
		veggies:
			roll < 0.3
				? veggies
				: roll < 0.65
					? sample(veggies, veggies.length - 1 - Math.floor(random() * 2), random)
					: sample(veggies, 2 + Math.floor(random() * 3), random),
		sauces: random() < 0.1 ? [] : sample(ids('sauce'), random() < 0.65 ? 1 : 2, random),
		seasoning: random() < 0.6,
		meal,
		drink: meal ? pick(ids('drink'), random) : undefined,
		side: meal ? pick(ids('side'), random) : undefined,
		where: random() < 0.5 ? 'here' : 'togo',
		payment: random() < 0.75 ? 'card' : 'cash',
		extras: random() < 0.3,
		receipt: random() < 0.4
	};
}

/** Price in cents. */
export function priceOf(order: Order): number {
	let cents = SUB_PRICES[order.sub ?? ''] ?? 599;
	if (order.size === '30') cents += FOOTLONG_EXTRA;
	if (order.meal) cents += MEAL_EXTRA;
	if (order.doubleCheese) cents += DOUBLE_CHEESE_EXTRA;
	if (order.extraMeat) cents += EXTRA_MEAT_EXTRA;
	return cents;
}

/** "9,49 €" */
export function formatPrice(cents: number): string {
	return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')} €`;
}

/** "neun Euro neunundvierzig", as it is said at the till. */
export function sayPrice(cents: number): string {
	const euros = Math.floor(cents / 100);
	const rest = cents % 100;
	const euroWord = euros === 1 ? 'ein' : toGerman(euros);
	return rest === 0 ? `${euroWord} Euro` : `${euroWord} Euro ${toGerman(rest)}`;
}

function names(category: Category, chosen: string[]): string[] {
	return chosen.map((id) => findOption(category, id)?.de ?? id);
}

function joinList(items: string[]): string {
	if (items.length <= 1) return items.join('');
	return `${items.slice(0, -1).join(', ')} und ${items.at(-1)}`;
}

/** "alles", "alles außer Zwiebeln", "Salat, Tomaten und Gurken", or the given word for none. */
export function describeSeveral(category: Category, chosen: string[], none: string): string {
	const all = ids(category);
	if (chosen.length === 0) return none;
	const missing = all.filter((id) => !chosen.includes(id));
	if (missing.length === 0) return 'alles';
	if (missing.length <= 2 && chosen.length > missing.length) {
		return `alles außer ${joinList(names(category, missing))}`;
	}
	return joinList(names(category, chosen));
}

const yesNo = (value: boolean) => (value ? 'ja' : 'nein');

/** A field's value written out in German, for the receipt. Undefined if it was never answered. */
export function describeField(field: Field, order: Order): string | undefined {
	const value = order[field];
	if (value === undefined) return undefined;
	switch (field) {
		case 'sub':
			return findOption('sub', order.sub)?.de;
		case 'size':
			return order.size === '30' ? 'Footlong (30 cm)' : '15 cm';
		case 'bread':
			return findOption('bread', order.bread)?.de;
		case 'cheese':
			return findOption('cheese', order.cheese)?.de;
		case 'veggies':
			return describeSeveral('veggie', order.veggies!, 'kein Gemüse');
		case 'sauces':
			return describeSeveral('sauce', order.sauces!, 'keine Soße');
		case 'drink':
			return findOption('drink', order.drink)?.de;
		case 'side':
			return findOption('side', order.side)?.de;
		case 'where':
			return order.where === 'togo' ? 'zum Mitnehmen' : 'zum hier Essen';
		case 'payment':
			return order.payment === 'card' ? 'mit Karte' : 'bar';
		case 'finished':
			return order.finished ? 'das ist alles' : 'noch etwas';
		default:
			return yesNo(value as boolean);
	}
}

/** English labels for the ticket and the receipt. */
export const FIELD_LABELS: Record<Field, string> = {
	sub: 'Sandwich',
	size: 'Size',
	bread: 'Bread',
	cheese: 'Cheese',
	toasted: 'Toasted',
	veggies: 'Vegetables',
	sauces: 'Sauce',
	seasoning: 'Salt and pepper',
	meal: 'As a meal',
	drink: 'Drink',
	side: 'Side',
	where: 'Eat in or take away',
	finished: 'Anything else',
	payment: 'Payment',
	extraMeat: 'Extra meat offered',
	doubleCheese: 'Double cheese offered',
	points: 'Points card',
	receipt: 'Receipt'
};

export interface ScoreLine {
	field: Field;
	label: string;
	/** What the ticket asked for, in German. */
	expected: string;
	/** What was ordered, in German. */
	got: string;
	ok: boolean;
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/**
 * Compares what was ordered with the ticket, step by step. Only steps that
 * came up in the conversation are scored. `soldOut` is a bread the employee
 * said was unavailable: any other bread is then right.
 */
export function scoreRound(ticket: Ticket, order: Order, soldOut?: string): ScoreLine[] {
	const wanted: Order = {
		sub: ticket.sub,
		size: ticket.size,
		bread: ticket.bread,
		cheese: ticket.cheese,
		toasted: ticket.toasted,
		veggies: ticket.veggies,
		sauces: ticket.sauces,
		seasoning: ticket.seasoning,
		meal: ticket.meal,
		drink: ticket.drink,
		side: ticket.side,
		where: ticket.where,
		finished: true,
		payment: ticket.payment,
		extraMeat: ticket.extras,
		doubleCheese: ticket.extras,
		points: false,
		receipt: ticket.receipt
	};
	const lines: ScoreLine[] = [];
	for (const field of Object.keys(FIELD_LABELS) as Field[]) {
		const got = describeField(field, order);
		const expected = describeField(field, wanted);
		// Not asked in this round (no meal, no curveball), or not part of the ticket.
		if (got === undefined || expected === undefined) continue;
		let ok: boolean;
		let expectedText = expected;
		if (field === 'bread' && soldOut === ticket.bread) {
			ok = order.bread !== soldOut;
			expectedText = `ein anderes Brot (${expected} war aus)`;
		} else if (field === 'veggies' || field === 'sauces') {
			ok = sameSet(order[field]!, wanted[field]!);
		} else {
			ok = order[field] === wanted[field];
		}
		lines.push({ field, label: FIELD_LABELS[field], expected: expectedText, got, ok });
	}
	return lines;
}
