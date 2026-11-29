import { parseNumber, parseSpoken, toGerman, toGermanYear } from '#lib/german/numbers.ts';
import { SRS } from '#lib/srs/config.ts';
import { Session, applyGrade, gradeAnswer, newCardState, thinkTime } from '#lib/srs/scheduler.ts';
import type { AnswerMode, Attempt, CardState, Grade } from '#lib/srs/types.ts';
import type { ProgressStore } from '#lib/storage/progress-store.ts';
import { DEFAULT_ENABLED_SETS, NUMBERS_MODULE, getSet, sanitizeEnabledSets } from './sets';

/**
 * question: waiting for the first answer
 * wrong:    a wrong answer was given; the learner may try again
 * revealed: the answer is shown on request
 * correct:  right answer, about to move on
 */
export type Phase = 'question' | 'wrong' | 'revealed' | 'correct';

/** How long the "correct" confirmation stays before the next number. */
const ADVANCE_DELAY_MS = 900;
/** An interim speech result must hold this long before it counts, so "drei" is not taken from "dreißig". */
const SPEECH_SETTLE_MS = 450;

export class NumbersPractice {
	loaded = $state(false);
	current = $state<number | null>(null);
	phase = $state<Phase>('question');
	/** What the learner answered when it was wrong, as typed or heard. */
	wrongAnswer = $state('');
	lastGrade = $state<Grade | null>(null);
	/** The last correct answer came after a long idle stretch and was left out of the stats. */
	uncounted = $state(false);
	/** While paused the number is hidden and nothing is timed, graded or recorded. */
	paused = $state(false);
	enabledSets = $state<string[]>([...DEFAULT_ENABLED_SETS]);
	micEnabled = $state(true);
	soundEnabled = $state(true);
	sessionAnswers = $state(0);
	sessionCorrect = $state(0);

	/** The German word for the current number. */
	readonly word = $derived(this.current === null ? '' : toGerman(this.current));
	/** How the current number is read as a year, when the Years drill is on and that differs. */
	readonly yearWord = $derived.by(() => {
		const n = this.current;
		if (n === null || !this.enabledSets.includes('years') || !getSet('years')?.contains(n)) return '';
		const asYear = toGermanYear(n);
		return asYear === this.word ? '' : asYear;
	});

	private readonly store: ProgressStore;
	private states = new Map<string, CardState>();
	private session: Session | null = null;
	private shownAt = 0;
	/** Whether the current number has already been graded (only the first answer counts). */
	private graded = false;
	private advanceTimer: ReturnType<typeof setTimeout> | null = null;
	private settleTimer: ReturnType<typeof setTimeout> | null = null;
	private candidateAt: number | null = null;

	/** Called when a spoken answer was used, so the recogniser can drop the rest of that utterance. */
	onvoiceused: (() => void) | null = null;
	/** Called for every answer: the grade of a first try, 'ok' for a later correct try, 'wrong' for a miss. */
	onfeedback: ((grade: Grade) => void) | null = null;

	constructor(store: ProgressStore) {
		this.store = store;
	}

	async load(): Promise<void> {
		const [states, settings] = await Promise.all([
			this.store.getCardStates(NUMBERS_MODULE),
			this.store.getSettings(NUMBERS_MODULE)
		]);
		this.states = new Map(states.map((state) => [state.itemId, state]));
		this.enabledSets = sanitizeEnabledSets(settings?.enabledSets);
		this.micEnabled = settings?.micEnabled ?? true;
		this.soundEnabled = settings?.soundEnabled ?? true;
		this.startSession();
		this.loaded = true;
	}

	destroy(): void {
		this.clearTimers();
		this.onvoiceused = null;
		this.onfeedback = null;
	}

	/** Switches a number set on or off. The last enabled set cannot be switched off. */
	async toggleSet(id: string, enabled: boolean): Promise<void> {
		const next = enabled
			? [...this.enabledSets, id]
			: this.enabledSets.filter((setId) => setId !== id);
		const sanitized = sanitizeEnabledSets(next);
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

	/** A typed answer. Returns whether it was accepted as an answer at all. */
	submitTyped(text: string): boolean {
		if (this.blocked() || text.trim() === '') return false;
		const responseMs = performance.now() - this.shownAt;
		const correct = parseNumber(text) === this.current;
		this.resolve(correct, 'typed', text.trim(), responseMs);
		return true;
	}

	/** Speech recognition results; several alternatives for the same utterance. */
	handleSpeech(alternatives: string[], isFinal: boolean): void {
		if (this.blocked() || this.current === null) return;
		const target = this.current;
		const matched = alternatives.find((text) => parseSpoken(text) === target);

		if (this.settleTimer) clearTimeout(this.settleTimer);
		this.settleTimer = null;

		if (matched !== undefined) {
			// Time the answer from the first moment it was heard correctly.
			this.candidateAt ??= performance.now();
			const responseMs = this.candidateAt - this.shownAt;
			const accept = () => {
				this.settleTimer = null;
				if (this.current !== target || this.phase === 'correct') return;
				this.onvoiceused?.();
				this.resolve(true, 'voice', matched, responseMs);
			};
			if (isFinal) accept();
			else this.settleTimer = setTimeout(accept, SPEECH_SETTLE_MS);
			return;
		}

		this.candidateAt = null;
		if (!isFinal) return;
		// A finished utterance with a different number is a wrong answer; anything else is noise.
		const heard = alternatives.find((text) => parseSpoken(text) !== null);
		if (heard === undefined) return;
		this.onvoiceused?.();
		this.resolve(false, 'voice', heard, performance.now() - this.shownAt);
	}

	/** Shows the answer. Counts as wrong if the number was not answered yet. */
	reveal(): void {
		if (this.blocked() || this.phase === 'revealed') return;
		if (!this.graded) this.grade(false, 'reveal', '', performance.now() - this.shownAt);
		this.phase = 'revealed';
	}

	/**
	 * Stops practice without counting anything. A number that was not answered
	 * yet is left ungraded and stays in the queue.
	 */
	pause(): void {
		if (this.paused || this.current === null) return;
		this.clearTimers();
		this.paused = true;
	}

	/** Continues with a fresh number, since the paused one was already seen. */
	resume(): void {
		if (!this.paused) return;
		this.paused = false;
		this.next();
	}

	/** Moves to the next number. */
	next(): void {
		this.clearTimers();
		const id = this.session?.next() ?? null;
		this.current = id === null ? null : Number(id);
		this.phase = 'question';
		this.wrongAnswer = '';
		this.lastGrade = null;
		this.uncounted = false;
		this.graded = false;
		this.candidateAt = null;
		this.shownAt = performance.now();
	}

	/** True when answers are not being taken. */
	private blocked(): boolean {
		return this.paused || this.current === null || this.phase === 'correct';
	}

	private startSession(): void {
		const groups = this.enabledSets.map((id) => (getSet(id)?.numbers() ?? []).map(String));
		this.session = new Session(groups, this.states);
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
			this.phase = 'correct';
			this.advanceTimer = setTimeout(() => this.next(), ADVANCE_DELAY_MS);
		} else {
			this.wrongAnswer = answer;
			// Keep the answer on screen if it was already revealed.
			if (this.phase !== 'revealed') this.phase = 'wrong';
		}
	}

	private grade(correct: boolean, mode: AnswerMode, answer: string, responseMs: number): void {
		if (this.current === null) return;
		this.graded = true;
		const itemId = String(this.current);
		const now = new Date();
		const thinkMs = thinkTime(responseMs, mode, this.word.length);
		const grade = gradeAnswer(correct, thinkMs);
		const previous = this.states.get(itemId) ?? newCardState(NUMBERS_MODULE, itemId, now);
		const updated = applyGrade(previous, grade, thinkMs, now);

		this.states.set(itemId, updated);
		this.session?.answer(itemId, grade, updated.strength);
		this.lastGrade = grade;
		this.sessionAnswers += 1;
		if (correct) this.sessionCorrect += 1;

		const attempt: Attempt = {
			id: crypto.randomUUID(),
			module: NUMBERS_MODULE,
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
			module: NUMBERS_MODULE,
			enabledSets: this.enabledSets,
			micEnabled: this.micEnabled,
			soundEnabled: this.soundEnabled,
			updatedAt: new Date().toISOString()
		});
	}

	private clearTimers(): void {
		if (this.advanceTimer) clearTimeout(this.advanceTimer);
		if (this.settleTimer) clearTimeout(this.settleTimer);
		this.advanceTimer = this.settleTimer = null;
	}
}
