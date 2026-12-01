import { SRS } from '#lib/srs/config.ts';
import {
	Session,
	applyGrade,
	gradeAnswer,
	newCardState,
	thinkTime,
	type Thresholds
} from '#lib/srs/scheduler.ts';
import type { AnswerMode, Attempt, CardState, Grade } from '#lib/srs/types.ts';
import type { ProgressStore } from '#lib/storage/progress-store.ts';

/**
 * question: waiting for the first answer
 * wrong:    a wrong answer was given; the learner may try again
 * revealed: the answer is shown on request
 * correct:  right answer, about to move on
 */
export type Phase = 'question' | 'wrong' | 'revealed' | 'correct';

/** correct / wrong: an answer to grade. noise: not an attempt at an answer; ignored. */
export type Verdict = 'correct' | 'wrong' | 'noise';

/** A group of items the learner can switch on or off. */
export interface PracticeSet {
	id: string;
	label: string;
	/** A few example words. Keep it short: it is shown on one line. */
	description: string;
	/**
	 * range: the main sets; they do not overlap each other.
	 * drill: a focused selection that overlaps the ranges.
	 */
	kind: 'range' | 'drill';
	items(): string[];
}

/** What a learning module tells the practice engine about its material. */
export interface Subject {
	/** Module id under which progress is stored. */
	module: string;
	sets: PracticeSet[];
	/** Turns saved set ids into a valid, non-empty selection. */
	sanitizeSets(ids: readonly string[] | undefined): string[];
	/** Judges an answer to an item. `spoken` answers come from speech recognition. */
	judge(itemId: string, text: string, spoken: boolean): Verdict;
	/** Length of the expected answer, for the speaking/typing time allowance. */
	answerLength(itemId: string): number;
	/** Speed thresholds, if this module needs other than the defaults. */
	thresholds?: Thresholds;
	/**
	 * How long an interim speech result must hold before it counts, so the
	 * start of a longer answer ("drei" of "dreißig") is not taken as the answer.
	 */
	settleMs?: number;
	/** Module-specific switches and their defaults. */
	options?: Record<string, boolean>;
	/** Whether the microphone is on before the learner chooses. Defaults to on. */
	micDefault?: boolean;
}

/** How long the "correct" confirmation stays before the next item. */
const ADVANCE_DELAY_MS = 900;
const DEFAULT_SETTLE_MS = 450;

/**
 * One learner practising one module: which item is shown, what happens when
 * it is answered, pausing, and the saved settings. Independent of what the
 * items are; a module supplies a `Subject`.
 */
export class Practice {
	loaded = $state(false);
	/** Id of the item being asked, or null if there is nothing to practise. */
	item = $state<string | null>(null);
	phase = $state<Phase>('question');
	/** What the learner answered when it was wrong, as typed or heard. */
	wrongAnswer = $state('');
	lastGrade = $state<Grade | null>(null);
	/** The last correct answer came after a long idle stretch and was left out of the stats. */
	uncounted = $state(false);
	/**
	 * The item was missed and then answered: its answer stays on screen until
	 * the learner continues, so there is time to read it.
	 */
	held = $state(false);
	/** While held: the time after which practice continues by itself, or null if it waits. */
	countdownMs = $state<number | null>(null);
	/** The item answered before the current one, for a reminder of its answer. */
	previous = $state<string | null>(null);
	/**
	 * Set by the page: how long a held answer waits before continuing by itself.
	 * Null waits for the learner; a time suits hands-free practice by voice.
	 */
	autoContinueMs: number | null = null;
	/** While paused the item is hidden and nothing is timed, graded or recorded. */
	paused = $state(false);
	enabledSets = $state<string[]>([]);
	micEnabled = $state(true);
	soundEnabled = $state(true);
	options = $state<Record<string, boolean>>({});
	sessionAnswers = $state(0);
	sessionCorrect = $state(0);

	readonly subject: Subject;
	private readonly store: ProgressStore;
	private states = new Map<string, CardState>();
	private session: Session | null = null;
	private shownAt = 0;
	/** Whether the current item has already been graded (only the first answer counts). */
	private graded = false;
	private advanceTimer: ReturnType<typeof setTimeout> | null = null;
	private settleTimer: ReturnType<typeof setTimeout> | null = null;
	private candidateAt: number | null = null;

	/** Called when a spoken answer was used, so the recogniser can drop the rest of that utterance. */
	onvoiceused: (() => void) | null = null;
	/** Called for every answer: the grade of a first try, 'ok' for a later correct try, 'wrong' for a miss. */
	onfeedback: ((grade: Grade) => void) | null = null;

	constructor(store: ProgressStore, subject: Subject) {
		this.store = store;
		this.subject = subject;
		this.enabledSets = subject.sanitizeSets(undefined);
		this.options = { ...subject.options };
		this.micEnabled = subject.micDefault ?? true;
	}

	async load(): Promise<void> {
		const { module } = this.subject;
		const [states, settings] = await Promise.all([
			this.store.getCardStates(module),
			this.store.getSettings(module)
		]);
		this.states = new Map(states.map((state) => [state.itemId, state]));
		this.enabledSets = this.subject.sanitizeSets(settings?.enabledSets);
		this.micEnabled = settings?.micEnabled ?? this.subject.micDefault ?? true;
		this.soundEnabled = settings?.soundEnabled ?? true;
		// Only options the module knows; saved values win over the defaults.
		for (const key of Object.keys(this.options)) {
			const saved = settings?.options?.[key];
			if (typeof saved === 'boolean') this.options[key] = saved;
		}
		this.startSession();
		this.loaded = true;
	}

	destroy(): void {
		this.clearTimers();
		this.onvoiceused = null;
		this.onfeedback = null;
	}

	/** Switches a set on or off. The last enabled set cannot be switched off. */
	async toggleSet(id: string, enabled: boolean): Promise<void> {
		const next = enabled
			? [...this.enabledSets, id]
			: this.enabledSets.filter((setId) => setId !== id);
		const sanitized = this.subject.sanitizeSets(next);
		if (next.length === 0 || sanitized.join() === this.enabledSets.join()) return;
		this.enabledSets = sanitized;
		await this.saveSettings();
		this.startSession();
	}

	async setMicEnabled(enabled: boolean): Promise<void> {
		this.micEnabled = enabled;
		await this.saveSettings();
	}

	async setSoundEnabled(enabled: boolean): Promise<void> {
		this.soundEnabled = enabled;
		await this.saveSettings();
	}

	/** Changes a module-specific switch. */
	async setOption(key: string, value: boolean): Promise<void> {
		if (!(key in this.options) || this.options[key] === value) return;
		this.options[key] = value;
		await this.saveSettings();
	}

	/** A typed answer. Returns whether it was accepted as an answer at all. */
	submitTyped(text: string): boolean {
		if (this.blocked() || this.item === null || text.trim() === '') return false;
		const responseMs = performance.now() - this.shownAt;
		const correct = this.subject.judge(this.item, text, false) === 'correct';
		this.resolve(correct, 'typed', text.trim(), responseMs);
		return true;
	}

	/** Speech recognition results; several alternatives for the same utterance. */
	handleSpeech(alternatives: string[], isFinal: boolean): void {
		if (this.blocked() || this.item === null) return;
		const target = this.item;
		const verdicts = alternatives.map((text) => this.subject.judge(target, text, true));
		const matched = alternatives[verdicts.indexOf('correct')];

		if (this.settleTimer) clearTimeout(this.settleTimer);
		this.settleTimer = null;

		if (matched !== undefined) {
			// Time the answer from the first moment it was heard correctly.
			this.candidateAt ??= performance.now();
			const responseMs = this.candidateAt - this.shownAt;
			const accept = () => {
				this.settleTimer = null;
				if (this.item !== target || this.phase === 'correct') return;
				this.onvoiceused?.();
				this.resolve(true, 'voice', matched, responseMs);
			};
			if (isFinal) accept();
			else this.settleTimer = setTimeout(accept, this.subject.settleMs ?? DEFAULT_SETTLE_MS);
			return;
		}

		this.candidateAt = null;
		if (!isFinal) return;
		// A finished utterance holding a different answer is wrong; anything else is noise.
		const heard = alternatives[verdicts.indexOf('wrong')];
		if (heard === undefined) return;
		this.onvoiceused?.();
		this.resolve(false, 'voice', heard, performance.now() - this.shownAt);
	}

	/** Shows the answer. Counts as wrong if the item was not answered yet. */
	reveal(): void {
		if (this.blocked() || this.phase === 'revealed') return;
		if (!this.graded) this.grade(false, 'reveal', '', performance.now() - this.shownAt);
		this.phase = 'revealed';
	}

	/**
	 * Stops practice without counting anything. An item that was not answered
	 * yet is left ungraded and stays in the queue.
	 */
	pause(): void {
		if (this.paused || this.item === null) return;
		this.clearTimers();
		this.paused = true;
	}

	/** Continues with a fresh item, since the paused one was already seen. */
	resume(): void {
		if (!this.paused) return;
		this.paused = false;
		this.next();
	}

	/** Leaves a held answer and goes on. */
	continue(): void {
		if (this.held && !this.paused) this.next();
	}

	/** Stops a held answer from continuing by itself. */
	hold(): void {
		if (!this.held || this.countdownMs === null) return;
		if (this.advanceTimer) clearTimeout(this.advanceTimer);
		this.advanceTimer = null;
		this.countdownMs = null;
	}

	/** Moves to the next item. */
	next(): void {
		this.clearTimers();
		// Answered or revealed items are remembered; skipped ones are not.
		if (this.graded && this.item !== null) this.previous = this.item;
		this.held = false;
		this.countdownMs = null;
		const id = this.session?.next() ?? null;
		if (id !== null) this.prepare(id);
		this.item = id;
		this.phase = 'question';
		this.wrongAnswer = '';
		this.lastGrade = null;
		this.uncounted = false;
		this.graded = false;
		this.candidateAt = null;
		this.shownAt = performance.now();
	}

	/** Hook for modules: called with each item just before it is shown. */
	protected prepare(_itemId: string): void {}

	/** True when answers are not being taken. */
	private blocked(): boolean {
		return this.paused || this.item === null || this.phase === 'correct';
	}

	private startSession(): void {
		const groups = this.enabledSets.map(
			(id) => this.subject.sets.find((set) => set.id === id)?.items() ?? []
		);
		this.session = new Session(groups, this.states);
		this.graded = false;
		this.previous = null;
		this.next();
	}

	private resolve(correct: boolean, mode: AnswerMode, answer: string, responseMs: number): void {
		const firstTry = !this.graded;
		if (firstTry && correct && responseMs > SRS.idleLimitMs) {
			// Too long to be thinking time: accept the answer, but keep it out of the stats.
			this.graded = true;
			this.uncounted = true;
		} else if (firstTry) {
			this.grade(correct, mode, answer, responseMs);
		}
		this.onfeedback?.(!correct ? 'wrong' : firstTry && this.lastGrade ? this.lastGrade : 'ok');
		if (correct) {
			// A revealed answer was already read; a missed one was not seen yet.
			const seen = this.phase === 'revealed';
			this.phase = 'correct';
			if (firstTry || seen) {
				this.advanceTimer = setTimeout(() => this.next(), ADVANCE_DELAY_MS);
			} else {
				// It stays until the learner goes on.
				this.held = true;
				this.countdownMs = this.autoContinueMs;
				if (this.countdownMs !== null) {
					this.advanceTimer = setTimeout(() => this.next(), this.countdownMs);
				}
			}
		} else {
			this.wrongAnswer = answer;
			// Keep the answer on screen if it was already revealed.
			if (this.phase !== 'revealed') this.phase = 'wrong';
		}
	}

	private grade(correct: boolean, mode: AnswerMode, answer: string, responseMs: number): void {
		const itemId = this.item;
		if (itemId === null) return;
		this.graded = true;
		const { module } = this.subject;
		const now = new Date();
		const thinkMs = thinkTime(responseMs, mode, this.subject.answerLength(itemId));
		const grade = gradeAnswer(correct, thinkMs, this.subject.thresholds);
		const previous = this.states.get(itemId) ?? newCardState(module, itemId, now);
		const updated = applyGrade(previous, grade, thinkMs, now);

		this.states.set(itemId, updated);
		this.session?.answer(itemId, grade, updated.strength);
		this.lastGrade = grade;
		this.sessionAnswers += 1;
		if (correct) this.sessionCorrect += 1;

		const attempt: Attempt = {
			id: crypto.randomUUID(),
			module,
			itemId,
			mode,
			grade,
			correct,
			responseMs: Math.round(responseMs),
			thinkMs,
			answer,
			createdAt: now.toISOString()
		};
		void this.store.putCardState(updated);
		void this.store.addAttempt(attempt);
	}

	private async saveSettings(): Promise<void> {
		await this.store.putSettings({
			module: this.subject.module,
			enabledSets: this.enabledSets,
			micEnabled: this.micEnabled,
			soundEnabled: this.soundEnabled,
			options: { ...this.options },
			updatedAt: new Date().toISOString()
		});
	}

	private clearTimers(): void {
		if (this.advanceTimer) clearTimeout(this.advanceTimer);
		if (this.settleTimer) clearTimeout(this.settleTimer);
		this.advanceTimer = this.settleTimer = null;
	}
}
