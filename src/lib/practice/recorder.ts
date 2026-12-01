import { SRS } from '#lib/srs/config.ts';
import type { Milestone, MilestoneKind, PracticeSession } from '#lib/srs/types.ts';
import type { ProgressStore } from '#lib/storage/progress-store.ts';

/**
 * Measures the time actually spent practising and keeps the record of the
 * current sitting. Time runs between `start` and `stop`; `lap` reads it off.
 * A stretch longer than the idle limit counts as the limit: the learner was away.
 */
export class SessionRecorder {
	private readonly store: ProgressStore;
	private readonly module: string;
	private readonly now: () => number;
	private mark: number | null = null;
	private session: PracticeSession | null = null;
	/** Active time and answers in this module before this sitting. */
	private earlierMs = 0;
	private earlierAnswers = 0;
	private reached = new Set<string>();

	constructor(store: ProgressStore, module: string, now: () => number = () => performance.now()) {
		this.store = store;
		this.module = module;
		this.now = now;
	}

	/** Reads what was recorded before, so totals and milestones continue from there. */
	async load(): Promise<void> {
		const [sessions, milestones] = await Promise.all([
			this.store.getSessions(this.module),
			this.store.getMilestones(this.module)
		]);
		this.earlierMs = sessions.reduce((sum, session) => sum + session.activeMs, 0);
		this.earlierAnswers = sessions.reduce((sum, session) => sum + session.answers, 0);
		this.reached = new Set(milestones.map((milestone) => `${milestone.kind}:${milestone.setId}`));
	}

	/** Active time in this module, all sittings together. */
	get moduleActiveMs(): number {
		return this.earlierMs + (this.session?.activeMs ?? 0);
	}

	/** Answers (for Subway: rounds) in this module, all sittings together. */
	get rounds(): number {
		return this.earlierAnswers + (this.session?.answers ?? 0);
	}

	start(): void {
		this.mark ??= this.now();
	}

	stop(): void {
		this.lap();
		this.mark = null;
		this.save();
	}

	/** Adds the time since the last call to the sitting and returns it. Zero while stopped. */
	lap(): number {
		if (this.mark === null) return 0;
		const now = this.now();
		const elapsed = Math.round(Math.min(Math.max(0, now - this.mark), SRS.idleLimitMs));
		this.mark = now;
		this.current().activeMs += elapsed;
		return elapsed;
	}

	/** Counts a graded answer and saves the sitting. */
	answer(correct: boolean): void {
		this.lap();
		const session = this.current();
		session.answers += 1;
		if (correct) session.correct += 1;
		this.save();
	}

	hasReached(kind: MilestoneKind, setId = ''): boolean {
		return this.reached.has(`${kind}:${setId}`);
	}

	/** Records a milestone the first time it is reached. */
	reach(kind: MilestoneKind, setId: string, activeMs: number, answers: number): void {
		if (this.hasReached(kind, setId)) return;
		this.reached.add(`${kind}:${setId}`);
		const milestone: Milestone = {
			id: crypto.randomUUID(),
			module: this.module,
			setId,
			kind,
			reachedAt: new Date().toISOString(),
			activeMs,
			answers,
			moduleActiveMs: this.moduleActiveMs
		};
		void this.store.addMilestone(milestone);
	}

	/** Writes the sitting, once it holds an answer. */
	save(): void {
		if (!this.session || this.session.answers === 0) return;
		this.session.endedAt = new Date().toISOString();
		void this.store.putSession({ ...this.session });
	}

	private current(): PracticeSession {
		if (!this.session) {
			const now = new Date().toISOString();
			this.session = {
				id: crypto.randomUUID(),
				module: this.module,
				startedAt: now,
				endedAt: now,
				activeMs: 0,
				answers: 0,
				correct: 0,
				estimated: false
			};
		}
		return this.session;
	}
}

/**
 * For practice done before time was recorded: estimates it from the answer
 * log, once per module. The figures run low, since the log only holds the
 * time up to each answer.
 */
export async function backfillTime(store: ProgressStore, module: string): Promise<void> {
	const [sessions, attempts] = await Promise.all([store.getSessions(module), store.getAttempts(module)]);
	if (sessions.length > 0 || attempts.length === 0) return;

	const perItem = new Map<string, number>();
	let activeMs = 0;
	for (const attempt of attempts) {
		const ms = Math.min(attempt.responseMs, SRS.idleLimitMs);
		activeMs += ms;
		perItem.set(attempt.itemId, (perItem.get(attempt.itemId) ?? 0) + ms);
	}
	const times = attempts.map((attempt) => attempt.createdAt).sort();
	await store.putSession({
		id: crypto.randomUUID(),
		module,
		startedAt: times[0],
		endedAt: times[times.length - 1],
		activeMs,
		answers: attempts.length,
		correct: attempts.filter((attempt) => attempt.correct).length,
		estimated: true
	});
	for (const state of await store.getCardStates(module)) {
		if (state.activeMs === undefined && perItem.has(state.itemId)) {
			await store.putCardState({ ...state, activeMs: perItem.get(state.itemId)! });
		}
	}
}
