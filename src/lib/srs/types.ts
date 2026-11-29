/**
 * Records are flat and keyed so they map one-to-one onto database tables later:
 * card_state (module, itemId), attempt (id), settings (module).
 */

export type Grade = 'fast' | 'ok' | 'slow' | 'wrong';
export type AnswerMode = 'voice' | 'typed' | 'reveal';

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
