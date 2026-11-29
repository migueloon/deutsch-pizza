/**
 * The conversation: which questions the employee asks, in which order, how
 * each answer is read, and an example of a good answer.
 */
import { MENU, findOption, type Category } from './menu';
import { describeSeveral, priceOf, sayPrice, type Order, type Ticket } from './order';
import {
	findOptions,
	normalize,
	parsePayment,
	parseSeveral,
	parseSize,
	parseWhere,
	parseYesNo
} from './understand';

/** Things the employee may bring up on their own initiative. */
export type Curveball = 'soldOut' | 'extraMeat' | 'doubleCheese' | 'points' | 'cardFailed' | 'receipt';
export const CURVEBALLS: Curveball[] = ['soldOut', 'extraMeat', 'doubleCheese', 'points', 'cardFailed', 'receipt'];

export type StepId =
	| 'sub' | 'size' | 'extraMeat' | 'bread' | 'soldOut' | 'cheese' | 'doubleCheese' | 'toast'
	| 'veggies' | 'sauces' | 'seasoning' | 'meal' | 'drink' | 'side' | 'where' | 'anything'
	| 'points' | 'pay' | 'cardFailed' | 'receipt' | 'bye';

/** State of a round beyond the order itself. */
export interface Round {
	curveballs: Set<Curveball>;
	/** The bread that turned out to be sold out, once that happened. */
	soldOut?: string;
	/** Steps finished that leave no trace in the order. */
	done: Set<StepId>;
	/** Which wording of each question is used in this round. */
	wording: Partial<Record<StepId, number>>;
}

/** What an answer changes: fields of the order, and steps to mark done. */
export interface Reading {
	order?: Partial<Order>;
	done?: StepId[];
	/** A remark from the employee before moving on. */
	remark?: string;
}

export interface Step {
	id: StepId;
	/** The ways the employee asks. One is used per round. */
	ask: ((order: Order, round: Round) => string)[];
	/** What the employee answers to "Was gibt es?". */
	options?: (order: Order, round: Round) => string;
	/** Reads an answer, or returns null if it is not an answer to this question. */
	read(text: string, order: Order, round: Round): Reading | null;
	/** A good answer: the ticket's, or any sensible one in a free order. */
	example(ticket: Ticket | null, order: Order, round: Round): string;
	/** "Noch einmal" is an answer here, not a request to repeat. */
	takesAnything?: boolean;
}

const say = (text: string) => () => text;

function listOf(category: Category, exclude?: string): string {
	const items = MENU[category].filter((item) => item.id !== exclude && item.id !== 'none').map((item) => item.de);
	return `Wir haben ${items.slice(0, -1).join(', ')} und ${items.at(-1)}.`;
}

/** One option of a category, or null. */
function one(text: string, category: Category): string | null {
	return findOptions(text, MENU[category]).ids[0] ?? null;
}

const name = (category: Category, id: string | undefined) => findOption(category, id)?.de ?? '';
const yes = (value: boolean) => (value ? 'Ja, gerne.' : 'Nein, danke.');

const TOAST = { yes: ['getoastet', 'toasten', 'warm', 'toast'], no: ['nicht getoastet', 'ungetoastet', 'nicht toasten', 'kalt'] };
const MEAL = { yes: ['als menue', 'im menue', 'menue'], no: ['nur das sub', 'nur das sandwich', 'ohne menue', 'kein menue'] };
const SEASONING = { yes: ['salz', 'pfeffer', 'beides'], no: ['ohne salz', 'weder noch'] };

export const STEPS: Record<StepId, Step> = {
	sub: {
		id: 'sub',
		ask: [say('Hallo! Was darf es sein?'), say('Guten Tag! Was hätten Sie gern?'), say('Hallo! Was kann ich für Sie tun?')],
		options: () => listOf('sub'),
		// The size and the bread are often said in the same breath.
		read(text) {
			const found = findOptions(text, MENU.sub);
			if (found.ids.length === 0) return null;
			const order: Partial<Order> = { sub: found.ids[0] };
			const size = parseSize(found.rest);
			if (size) order.size = size;
			const bread = one(found.rest, 'bread');
			if (bread) order.bread = bread;
			return { order };
		},
		example: (ticket) => `Ein ${name('sub', ticket?.sub ?? 'chicken-teriyaki')}, bitte.`
	},
	size: {
		id: 'size',
		ask: [say('15 Zentimeter oder Footlong?'), say('Das kleine oder das große?'), say('Als 15-Zentimeter-Sub oder als Footlong?')],
		options: say('Es gibt 15 Zentimeter oder Footlong, das sind 30 Zentimeter.'),
		read(text) {
			const size = parseSize(text);
			return size ? { order: { size } } : null;
		},
		example: (ticket) => ((ticket?.size ?? '15') === '30' ? 'Footlong, bitte.' : 'Fünfzehn Zentimeter, bitte.')
	},
	extraMeat: {
		id: 'extraMeat',
		ask: [say('Möchten Sie extra Fleisch für zwei Euro?'), say('Doppelt Fleisch dazu? Das kostet zwei Euro mehr.')],
		read(text) {
			const answer = parseYesNo(text, { yes: ['extra', 'doppelt'] });
			return answer === null ? null : { order: { extraMeat: answer } };
		},
		example: (ticket) => yes(ticket?.extras ?? false)
	},
	bread: {
		id: 'bread',
		ask: [say('Welches Brot hätten Sie gern?'), say('Auf welchem Brot?'), say('Welches Brot darf es sein?')],
		options: () => listOf('bread'),
		read(text) {
			const bread = one(text, 'bread');
			return bread ? { order: { bread } } : null;
		},
		example: (ticket) => `${name('bread', ticket?.bread ?? 'wholegrain')}, bitte.`
	},
	soldOut: {
		id: 'soldOut',
		ask: [
			(_, round) => `${name('bread', round.soldOut)} ist leider aus. Welches andere Brot möchten Sie?`,
			(_, round) => `Oh, ${name('bread', round.soldOut)} haben wir leider nicht mehr. Welches Brot stattdessen?`
		],
		options: (_, round) => listOf('bread', round.soldOut),
		read(text, _, round) {
			const bread = one(text, 'bread');
			return bread && bread !== round.soldOut ? { order: { bread }, done: ['soldOut'] } : null;
		},
		example: (_, __, round) => `Dann ${name('bread', MENU.bread.find((item) => item.id !== round.soldOut)!.id)}, bitte.`
	},
	cheese: {
		id: 'cheese',
		ask: [say('Welchen Käse möchten Sie?'), say('Mit welchem Käse?'), say('Welcher Käse darf es sein?')],
		options: () => `${listOf('cheese')} Oder ohne Käse.`,
		read(text) {
			const cheese = one(text, 'cheese');
			return cheese ? { order: { cheese } } : null;
		},
		example(ticket) {
			const cheese = ticket?.cheese ?? 'cheddar';
			return cheese === 'none' ? 'Ohne Käse, bitte.' : `${name('cheese', cheese)}, bitte.`;
		}
	},
	doubleCheese: {
		id: 'doubleCheese',
		ask: [say('Doppelt Käse für 80 Cent?'), say('Möchten Sie extra Käse? Das sind 80 Cent mehr.')],
		read(text) {
			const answer = parseYesNo(text, { yes: ['extra', 'doppelt'] });
			return answer === null ? null : { order: { doubleCheese: answer } };
		},
		example: (ticket) => yes(ticket?.extras ?? false)
	},
	toast: {
		id: 'toast',
		ask: [say('Soll ich es toasten?'), say('Getoastet?'), say('Möchten Sie es getoastet?')],
		read(text) {
			const answer = parseYesNo(text, TOAST);
			return answer === null ? null : { order: { toasted: answer } };
		},
		example: (ticket) => ((ticket?.toasted ?? true) ? 'Ja, getoastet, bitte.' : 'Nein, nicht getoastet.')
	},
	veggies: {
		id: 'veggies',
		ask: [say('Welches Gemüse möchten Sie?'), say('Was darf an Gemüse drauf?'), say('Welchen Salat und welches Gemüse?')],
		options: () => listOf('veggie'),
		read(text) {
			const veggies = parseSeveral(text, MENU.veggie);
			return veggies ? { order: { veggies } } : null;
		},
		example(ticket) {
			const text = describeSeveral('veggie', ticket?.veggies ?? MENU.veggie.map((item) => item.id), 'kein Gemüse');
			return `${text[0].toUpperCase()}${text.slice(1)}, bitte.`;
		}
	},
	sauces: {
		id: 'sauces',
		ask: [say('Welche Soße?'), say('Welche Soße darf es sein?'), say('Und welche Soße möchten Sie?')],
		options: () => listOf('sauce'),
		read(text) {
			const sauces = parseSeveral(text, MENU.sauce);
			return sauces ? { order: { sauces } } : null;
		},
		example(ticket) {
			// Named one by one: "alles außer …" would be an odd way to order sauce.
			const chosen = ticket?.sauces ?? ['honey-mustard'];
			if (chosen.length === 0) return 'Keine Soße, danke.';
			return `${chosen.map((id) => name('sauce', id)).join(' und ')}, bitte.`;
		}
	},
	seasoning: {
		id: 'seasoning',
		ask: [say('Salz und Pfeffer?'), say('Mit Salz und Pfeffer?')],
		read(text) {
			const answer = parseYesNo(text, SEASONING);
			return answer === null ? null : { order: { seasoning: answer } };
		},
		example: (ticket) => yes(ticket?.seasoning ?? true)
	},
	meal: {
		id: 'meal',
		ask: [
			say('Als Menü, mit Getränk und Cookie?'),
			say('Möchten Sie ein Menü daraus machen?'),
			say('Im Menü mit Getränk und Cookie oder Chips?')
		],
		options: say('Im Menü bekommen Sie ein Getränk und einen Cookie oder Chips dazu.'),
		// "Ja, mit Cola und einem Cookie" answers the next two questions as well.
		read(text) {
			const drink = one(text, 'drink');
			const side = one(text, 'side');
			const answer = parseYesNo(text, MEAL) ?? (drink || side ? true : null);
			if (answer === null) return null;
			if (!answer) return { order: { meal: false } };
			const order: Partial<Order> = { meal: true };
			if (drink) order.drink = drink;
			if (side) order.side = side;
			return { order };
		},
		example: (ticket) => ((ticket?.meal ?? false) ? 'Ja, als Menü, bitte.' : 'Nein, danke. Nur das Sub.')
	},
	drink: {
		id: 'drink',
		ask: [say('Welches Getränk?'), say('Was möchten Sie trinken?')],
		options: () => listOf('drink'),
		read(text) {
			const drink = one(text, 'drink');
			return drink ? { order: { drink } } : null;
		},
		example: (ticket) => `${name('drink', ticket?.drink ?? 'water')}, bitte.`
	},
	side: {
		id: 'side',
		ask: [say('Cookie oder Chips?'), say('Dazu einen Cookie oder Chips?')],
		options: say('Sie können einen Cookie oder Chips nehmen.'),
		read(text) {
			const side = one(text, 'side');
			return side ? { order: { side } } : null;
		},
		example: (ticket) => ((ticket?.side ?? 'cookie') === 'cookie' ? 'Einen Cookie, bitte.' : 'Chips, bitte.')
	},
	where: {
		id: 'where',
		ask: [say('Zum hier Essen oder zum Mitnehmen?'), say('Hier essen oder mitnehmen?')],
		read(text) {
			const where = parseWhere(text);
			return where ? { order: { where } } : null;
		},
		example: (ticket) => ((ticket?.where ?? 'togo') === 'togo' ? 'Zum Mitnehmen, bitte.' : 'Zum hier Essen, bitte.')
	},
	anything: {
		id: 'anything',
		// The third wording is answered with "ja" where the first two take "nein".
		ask: [say('Sonst noch etwas?'), say('Darf es sonst noch etwas sein?'), say('Ist das alles?')],
		read(text, _, round) {
			const said = normalize(text);
			const closing = /\b(das ist alles|das wars|das war s|das waere alles|das war alles|alles|nichts mehr)\b/.test(said);
			const answer = parseYesNo(text);
			if (!closing && answer === null) return null;
			const finished = closing || (round.wording.anything === 2 ? answer === true : answer === false);
			return {
				order: { finished },
				remark: finished ? undefined : 'Tut mir leid, heute gibt es nur ein Sub pro Bestellung.'
			};
		},
		example: (_, __, round) => (round.wording.anything === 2 ? 'Ja, das ist alles.' : 'Nein, danke. Das ist alles.')
	},
	points: {
		id: 'points',
		ask: [say('Sammeln Sie Punkte?'), say('Haben Sie die Subway-App?')],
		read(text) {
			const answer = parseYesNo(text);
			return answer === null ? null : { order: { points: answer } };
		},
		example: () => 'Nein, danke.'
	},
	pay: {
		id: 'pay',
		ask: [
			(order) => `Das macht ${sayPrice(priceOf(order))}. Bar oder mit Karte?`,
			(order) => `${sayPrice(priceOf(order))}, bitte. Zahlen Sie bar oder mit Karte?`
		],
		read(text) {
			const payment = parsePayment(text);
			return payment ? { order: { payment } } : null;
		},
		example: (ticket) => ((ticket?.payment ?? 'card') === 'card' ? 'Mit Karte, bitte.' : 'Bar, bitte.')
	},
	cardFailed: {
		id: 'cardFailed',
		ask: [
			say('Die Kartenzahlung hat leider nicht funktioniert. Bitte halten Sie die Karte noch einmal ans Gerät.'),
			say('Das hat nicht geklappt. Können Sie die Karte bitte noch einmal auflegen?')
		],
		takesAnything: true,
		read: (text) => (normalize(text) === '' ? null : { done: ['cardFailed'], remark: 'Jetzt hat es geklappt.' }),
		example: () => 'Okay, noch einmal.'
	},
	receipt: {
		id: 'receipt',
		ask: [say('Brauchen Sie den Beleg?'), say('Möchten Sie den Bon?')],
		read(text) {
			const answer = parseYesNo(text);
			return answer === null ? null : { order: { receipt: answer } };
		},
		example: (ticket) => yes(ticket?.receipt ?? false)
	},
	bye: {
		id: 'bye',
		ask: [
			say('Vielen Dank! Guten Appetit und einen schönen Tag noch!'),
			say('Danke schön! Lassen Sie es sich schmecken. Tschüss!')
		],
		takesAnything: true,
		read: (text) => (normalize(text) === '' ? null : { done: ['bye'] }),
		example: () => 'Danke, gleichfalls! Tschüss!'
	}
};

/** The order of the conversation, with the condition under which each step is still open. */
const SEQUENCE: [StepId, (order: Order, round: Round) => boolean][] = [
	['sub', (o) => o.sub === undefined],
	['size', (o) => o.size === undefined],
	['extraMeat', (o, r) => r.curveballs.has('extraMeat') && o.extraMeat === undefined && !o.sub?.startsWith('veggie')],
	['bread', (o, r) => o.bread === undefined && r.soldOut === undefined],
	['soldOut', (_, r) => r.curveballs.has('soldOut') && !r.done.has('soldOut')],
	['cheese', (o) => o.cheese === undefined],
	['doubleCheese', (o, r) => r.curveballs.has('doubleCheese') && o.doubleCheese === undefined && o.cheese !== 'none'],
	['toast', (o) => o.toasted === undefined],
	['veggies', (o) => o.veggies === undefined],
	['sauces', (o) => o.sauces === undefined],
	['seasoning', (o) => o.seasoning === undefined],
	['meal', (o) => o.meal === undefined],
	['drink', (o) => o.meal === true && o.drink === undefined],
	['side', (o) => o.meal === true && o.side === undefined],
	['where', (o) => o.where === undefined],
	['anything', (o) => o.finished === undefined],
	['points', (o, r) => r.curveballs.has('points') && o.points === undefined],
	['pay', (o) => o.payment === undefined],
	['cardFailed', (o, r) => r.curveballs.has('cardFailed') && o.payment === 'card' && !r.done.has('cardFailed')],
	['receipt', (o, r) => r.curveballs.has('receipt') && o.receipt === undefined],
	['bye', (_, r) => !r.done.has('bye')]
];

/** The next question to ask, or null when the conversation is over. */
export function nextStep(order: Order, round: Round): StepId | null {
	return SEQUENCE.find(([, open]) => open(order, round))?.[0] ?? null;
}

/** How many steps are finished and how many there are in this round, for a progress bar. */
export function progress(order: Order, round: Round): number {
	const index = SEQUENCE.findIndex(([, open]) => open(order, round));
	return index === -1 ? 1 : index / SEQUENCE.length;
}
