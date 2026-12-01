import type { Attempt } from '#lib/srs/types.ts';
import { SessionRecorder } from '#lib/practice/recorder.ts';
import type { ProgressStore } from '#lib/storage/progress-store.ts';
import { randomTicket, scoreRound, type Field, type Order, type ScoreLine, type Ticket } from './order';
import { CURVEBALLS, STEPS, nextStep, progress, type Curveball, type Round, type StepId } from './script';
import { parseRequest } from './understand';

export const SUBWAY_MODULE = 'subway';

export interface ChatLine {
	who: 'employee' | 'you';
	text: string;
}

type Random = () => number;

/** Short acknowledgements the employee puts before the next question. */
const ACKS = ['Gerne.', 'Alles klar.', 'Okay.', 'Kommt sofort.', 'Sehr gern.', '', ''];
const NOT_UNDERSTOOD = [
	'Entschuldigung, das habe ich nicht verstanden.',
	'Wie bitte? Das habe ich nicht verstanden.',
	'Tut mir leid, das habe ich nicht verstanden.'
];

const DEFAULT_OPTIONS = { ticket: true, curveballs: false, voice: true, text: true };
export type SubwayOption = keyof typeof DEFAULT_OPTIONS;

/**
 * One customer at the counter: the employee asks, the learner answers, the
 * order fills up, and at the end it is compared with the ticket.
 */
export class SubwaySimulator {
	loaded = $state(false);
	phase = $state<'idle' | 'running' | 'done'>('idle');
	lines = $state<ChatLine[]>([]);
	order = $state<Order>({});
	/** What to order, or null in a free order. */
	ticket = $state<Ticket | null>(null);
	step = $state<StepId | null>(null);
	/** 0–1, how far the conversation is. */
	progress = $state(0);
	/** How often the employee did not understand an answer. */
	misunderstood = $state(0);
	/** How often an example answer or the list of options was asked for. */
	helpUsed = $state(0);
	/** An example answer for the current question, once asked for. */
	hint = $state('');
	/** The comparison with the ticket, after a ticket round. */
	result = $state<ScoreLine[] | null>(null);
	/** A bread that turned out to be sold out in this round. */
	soldOut = $state<string | undefined>(undefined);

	options = $state({ ...DEFAULT_OPTIONS });
	micEnabled = $state(true);
	soundEnabled = $state(true);

	/** Called with each line the employee says, to speak it aloud. */
	onsay: ((text: string) => void) | null = null;
	/** Called when a spoken answer was used, so the recogniser can drop the rest of that utterance. */
	onvoiceused: (() => void) | null = null;
	/** Called at the end of a round; `perfect` is null in a free order. */
	onfinish: ((perfect: boolean | null) => void) | null = null;

	private readonly store: ProgressStore;
	private readonly random: Random;
	private round: Round = { curveballs: new Set(), done: new Set(), wording: {} };
	/** The employee's current question, for "Wie bitte?". */
	private question = '';
	private askedAt = 0;
	/** How each field was answered, for the saved attempts. */
	private answered = new Map<Field, { mode: 'voice' | 'typed'; ms: number }>();

	private readonly recorder: SessionRecorder;

	constructor(store: ProgressStore, random: Random = Math.random) {
		this.store = store;
		this.random = random;
		this.recorder = new SessionRecorder(store, SUBWAY_MODULE);
	}

	async load(): Promise<void> {
		const [settings] = await Promise.all([this.store.getSettings(SUBWAY_MODULE), this.recorder.load()]);
		this.micEnabled = settings?.micEnabled ?? true;
		this.soundEnabled = settings?.soundEnabled ?? true;
		for (const key of Object.keys(DEFAULT_OPTIONS) as SubwayOption[]) {
			const saved = settings?.options?.[key];
			if (typeof saved === 'boolean') this.options[key] = saved;
		}
		this.loaded = true;
	}

	async setOption(key: SubwayOption, value: boolean): Promise<void> {
		this.options[key] = value;
		await this.saveSettings();
	}

	async setMicEnabled(enabled: boolean): Promise<void> {
		this.micEnabled = enabled;
		await this.saveSettings();
	}

	async setSoundEnabled(enabled: boolean): Promise<void> {
		this.soundEnabled = enabled;
		await this.saveSettings();
	}

	/** A new customer walks in. */
	start(): void {
		this.lines = [];
		this.order = {};
		this.result = null;
		this.hint = '';
		this.misunderstood = 0;
		this.helpUsed = 0;
		this.soldOut = undefined;
		this.answered = new Map();
		this.ticket = this.options.ticket ? randomTicket(this.random) : null;

		// One or two surprises per round.
		const curveballs = new Set<Curveball>();
		if (this.options.curveballs) {
			const pool = [...CURVEBALLS];
			const count = 1 + Math.floor(this.random() * 2);
			while (curveballs.size < count) {
				curveballs.add(pool.splice(Math.floor(this.random() * pool.length), 1)[0]);
			}
		}
		this.round = { curveballs, done: new Set(), wording: {} };
		this.recorder.start();
		this.phase = 'running';
		this.advance('');
	}

	/** Stops the round without a result. */
	abandon(): void {
		this.recorder.stop();
		this.phase = 'idle';
		this.step = null;
	}

	/**
	 * An answer from the customer. Returns whether the employee understood it
	 * (a request such as "Wie bitte?" counts as understood).
	 */
	answer(text: string, mode: 'voice' | 'typed' = 'typed'): boolean {
		const said = text.trim();
		if (this.phase !== 'running' || this.step === null || said === '') return false;
		// Each answer closes a stretch of active time; a long silence counts as being away.
		this.recorder.lap();
		this.lines.push({ who: 'you', text: said });
		const step = STEPS[this.step];

		const request = step.takesAnything ? null : parseRequest(said);
		if (request === 'repeat') {
			this.say(this.question);
			return true;
		}
		if (request === 'options') {
			this.helpUsed += 1;
			this.say(step.options?.(this.order, this.round) ?? this.question);
			return true;
		}

		const reading = step.read(said, this.order, this.round);
		if (reading === null) {
			this.misunderstood += 1;
			this.say(`${this.pick(NOT_UNDERSTOOD)} ${this.question}`);
			return false;
		}

		const ms = Math.round(performance.now() - this.askedAt);
		for (const field of Object.keys(reading.order ?? {}) as Field[]) {
			this.answered.set(field, { mode, ms });
		}
		Object.assign(this.order, reading.order);
		for (const id of reading.done ?? []) this.round.done.add(id);
		this.advance(reading.remark ?? this.pick(ACKS));
		return true;
	}

	/** Speech recognition results; several guesses for the same utterance. */
	handleSpeech(alternatives: string[], isFinal: boolean): void {
		if (!isFinal || this.phase !== 'running' || this.step === null) return;
		const step = STEPS[this.step];
		// Use the first guess the employee can make sense of; otherwise the best guess.
		const understood = alternatives.find(
			(text) =>
				(!step.takesAnything && parseRequest(text) !== null) ||
				step.read(text, this.order, this.round) !== null
		);
		this.onvoiceused?.();
		this.answer(understood ?? alternatives[0] ?? '', 'voice');
	}

	/** Shows an example of a good answer to the current question. */
	showHint(): void {
		if (this.phase !== 'running' || this.step === null || this.hint !== '') return;
		this.helpUsed += 1;
		this.hint = this.exampleAnswer();
	}

	/** A good answer to the current question: the ticket's, or a sensible one in a free order. */
	exampleAnswer(): string {
		if (this.step === null) return '';
		return STEPS[this.step].example(this.ticket, this.order, this.round);
	}

	/** Moves to the next open question, or ends the round. `lead` is said first. */
	private advance(lead: string): void {
		this.hint = '';
		const next = nextStep(this.order, this.round);
		this.step = next;
		this.progress = progress(this.order, this.round);
		if (next === null) {
			if (lead) this.say(lead);
			this.finish();
			return;
		}
		if (next === 'soldOut' && this.round.soldOut === undefined) {
			// The bread just chosen turns out to be gone.
			this.round.soldOut = this.order.bread;
			this.soldOut = this.order.bread;
			this.order.bread = undefined;
			this.answered.delete('bread');
		}
		const step = STEPS[next];
		const wording = (this.round.wording[next] ??= Math.floor(this.random() * step.ask.length));
		this.question = step.ask[wording](this.order, this.round);
		this.askedAt = performance.now();
		this.say(lead ? `${lead} ${this.question}` : this.question);
	}

	private finish(): void {
		this.phase = 'done';
		this.progress = 1;
		if (this.ticket === null) {
			// A free order is not scored, but it is practice: one round, counted as done.
			this.recorder.answer(true);
			this.recorder.stop();
			this.onfinish?.(null);
			return;
		}
		const result = scoreRound(this.ticket, this.order, this.round.soldOut);
		this.result = result;
		const perfect = result.every((line) => line.ok);
		const now = new Date().toISOString();
		const attempt = (itemId: string, correct: boolean, answer: string, field?: Field): Attempt => {
			const how = field ? this.answered.get(field) : undefined;
			return {
				id: crypto.randomUUID(),
				module: SUBWAY_MODULE,
				itemId,
				mode: how?.mode ?? 'typed',
				grade: correct ? 'ok' : 'wrong',
				correct,
				responseMs: how?.ms ?? 0,
				thinkMs: how?.ms ?? 0,
				answer,
				createdAt: now
			};
		};
		for (const line of result) void this.store.addAttempt(attempt(line.field, line.ok, line.got, line.field));
		void this.store.addAttempt(attempt('round', perfect, `${this.misunderstood} not understood, ${this.helpUsed} help`));
		this.recorder.answer(perfect);
		if (perfect) {
			this.recorder.reach('first_perfect_round', '', this.recorder.moduleActiveMs, this.recorder.rounds);
		}
		this.recorder.stop();
		this.onfinish?.(perfect);
	}

	private say(text: string): void {
		this.lines.push({ who: 'employee', text });
		this.onsay?.(text);
	}

	private pick<T>(items: T[]): T {
		return items[Math.floor(this.random() * items.length)];
	}

	private async saveSettings(): Promise<void> {
		await this.store.putSettings({
			module: SUBWAY_MODULE,
			enabledSets: [],
			micEnabled: this.micEnabled,
			soundEnabled: this.soundEnabled,
			options: { ...this.options },
			updatedAt: new Date().toISOString()
		});
	}
}
