import type { Attempt, CardState, ModuleSettings } from '#lib/srs/types.ts';

/**
 * Where learning progress is kept. Methods are async so a server-backed
 * implementation can replace the browser one without changing the callers.
 */
export interface ProgressStore {
	getCardStates(module: string): Promise<CardState[]>;
	putCardState(state: CardState): Promise<void>;
	getAttempts(module: string): Promise<Attempt[]>;
	addAttempt(attempt: Attempt): Promise<void>;
	getSettings(module: string): Promise<ModuleSettings | null>;
	putSettings(settings: ModuleSettings): Promise<void>;
	/** Deletes card states and attempts of a module. Settings are kept. */
	resetProgress(module: string): Promise<void>;
}

/** The subset of the Web Storage API this store needs. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

const PREFIX = 'deutsch-pizza:v1';
const MAX_ATTEMPTS = 3000;

/** Keeps each "table" as one JSON array under its own localStorage key. */
export class LocalStorageProgressStore implements ProgressStore {
	private cardStates: CardState[] | null = null;
	private attempts: Attempt[] | null = null;
	private settings: ModuleSettings[] | null = null;

	private readonly storage: KeyValueStorage;

	constructor(storage: KeyValueStorage) {
		this.storage = storage;
	}

	private read<T>(table: string): T[] {
		try {
			const raw = this.storage.getItem(`${PREFIX}:${table}`);
			const parsed: unknown = raw ? JSON.parse(raw) : [];
			return Array.isArray(parsed) ? (parsed as T[]) : [];
		} catch {
			return [];
		}
	}

	private write(table: string, rows: unknown[]): void {
		try {
			this.storage.setItem(`${PREFIX}:${table}`, JSON.stringify(rows));
		} catch (error) {
			// Storage full or blocked: practice continues, this change is just not saved.
			console.warn(`Could not save ${table}`, error);
		}
	}

	async getCardStates(module: string): Promise<CardState[]> {
		this.cardStates ??= this.read<CardState>('card_state');
		return this.cardStates.filter((row) => row.module === module);
	}

	async putCardState(state: CardState): Promise<void> {
		this.cardStates ??= this.read<CardState>('card_state');
		const index = this.cardStates.findIndex(
			(row) => row.module === state.module && row.itemId === state.itemId
		);
		if (index === -1) this.cardStates.push(state);
		else this.cardStates[index] = state;
		this.write('card_state', this.cardStates);
	}

	async getAttempts(module: string): Promise<Attempt[]> {
		this.attempts ??= this.read<Attempt>('attempt');
		return this.attempts.filter((row) => row.module === module);
	}

	async addAttempt(attempt: Attempt): Promise<void> {
		this.attempts ??= this.read<Attempt>('attempt');
		this.attempts.push(attempt);
		if (this.attempts.length > MAX_ATTEMPTS) {
			this.attempts = this.attempts.slice(-MAX_ATTEMPTS);
		}
		this.write('attempt', this.attempts);
	}

	async getSettings(module: string): Promise<ModuleSettings | null> {
		this.settings ??= this.read<ModuleSettings>('settings');
		return this.settings.find((row) => row.module === module) ?? null;
	}

	async putSettings(settings: ModuleSettings): Promise<void> {
		this.settings ??= this.read<ModuleSettings>('settings');
		const index = this.settings.findIndex((row) => row.module === settings.module);
		if (index === -1) this.settings.push(settings);
		else this.settings[index] = settings;
		this.write('settings', this.settings);
	}

	async resetProgress(module: string): Promise<void> {
		this.cardStates = this.read<CardState>('card_state').filter((row) => row.module !== module);
		this.attempts = this.read<Attempt>('attempt').filter((row) => row.module !== module);
		this.write('card_state', this.cardStates);
		this.write('attempt', this.attempts);
	}
}

let browserStore: ProgressStore | null = null;

/** The store for this browser. Only call in the browser. */
export function getProgressStore(): ProgressStore {
	browserStore ??= new LocalStorageProgressStore(localStorage);
	return browserStore;
}
