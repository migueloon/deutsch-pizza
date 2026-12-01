/**
 * Records are flat and keyed so they map one-to-one onto database tables later:
 * card_state (module, itemId), attempt (id), settings (module),
 * practice_session (id), milestone (id).
 */

export type Grade = 'fast' | 'ok' | 'slow' | 'wrong';
export type AnswerMode = 'voice' | 'typed' | 'tap' | 'reveal';

/** What the learner knows about one item. Key: (module, itemId). */
export interface CardState {
	module: string;
	itemId: string;
	/** 0 (unknown) … MAX_STRENGTH (answered fast, repeatedly). */
	strength: number;
	/** Moving average of thinking time over correct answers; null until the first one. */
	avgThinkMs: number | null;
	seen: number;
	correct: number;
	wrong: number;
	lastSeenAt: string | null;
	updatedAt: string;
	/**
	 * The fields below were added later; rows saved before have none of them.
	 * Time this item was on screen, question and feedback, without pauses.
	 */
	activeMs?: number;
	/** When the item first reached mastery (see MASTERY), and what that took. */
	masteredAt?: string | null;
	activeMsAtMastery?: number | null;
	seenAtMastery?: number | null;
	/** When a miss in another module last lowered this card's strength. */
	nudgedAt?: string | null;
}

/** One sitting in one module. Key: id. Updated while it runs. */
export interface PracticeSession {
	id: string;
	module: string;
	startedAt: string;
	endedAt: string;
	/** Time actually spent practising: no pauses, and no single idle stretch over the idle limit. */
	activeMs: number;
	answers: number;
	correct: number;
	/** Reconstructed from the answer log for practice done before sessions were recorded. */
	estimated: boolean;
}

export type MilestoneKind = 'set_mastered' | 'first_perfect_round';

/** Something reached for the first time. Append-only. Key: id. */
export interface Milestone {
	id: string;
	module: string;
	/** The set that was mastered; empty for milestones of a whole module. */
	setId: string;
	kind: MilestoneKind;
	reachedAt: string;
	/** Active time spent on the set's items up to then (for module milestones: on the module). */
	activeMs: number;
	/** Answers given to the set's items up to then. */
	answers: number;
	/** Active time spent in the whole module up to then. */
	moduleActiveMs: number;
}

/** One graded answer. Append-only log. */
export interface Attempt {
	id: string;
	module: string;
	itemId: string;
	mode: AnswerMode;
	grade: Grade;
	correct: boolean;
	/** Time from the item appearing to the answer. */
	responseMs: number;
	/** responseMs minus the allowance for speaking or typing the answer. */
	thinkMs: number;
	/** What was typed or heard. */
	answer: string;
	createdAt: string;
}

/** Per-module preferences. Key: module. */
export interface ModuleSettings {
	module: string;
	enabledSets: string[];
	micEnabled: boolean;
	soundEnabled: boolean;
	/** Module-specific switches, e.g. which clock faces the Time module shows. */
	options?: Record<string, boolean>;
	updatedAt: string;
}
