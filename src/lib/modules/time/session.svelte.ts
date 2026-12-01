import { matchesTime, parseTime, timeFromId, toGermanTime } from '#lib/german/time.ts';
import { Practice, type Subject } from '#lib/practice/practice.svelte.ts';
import { SRS } from '#lib/srs/config.ts';
import type { ProgressStore } from '#lib/storage/progress-store.ts';
import { TIME_MODULE, TIME_SETS, sanitizeEnabledSets, timeConcepts } from './sets';

export type ClockFace = 'analog' | 'digital';
const FACES: ClockFace[] = ['analog', 'digital'];

const subject: Subject = {
	module: TIME_MODULE,
	sets: TIME_SETS,
	sanitizeSets: sanitizeEnabledSets,
	concepts: timeConcepts,
	judge(itemId, text, spoken) {
		// Typed answers must be in words; the recogniser writes digits by itself.
		const understood = parseTime(text, { digits: spoken });
		// Typed text is always an attempt; speech that is not a time is noise.
		if (understood === null) return spoken ? 'noise' : 'wrong';
		return matchesTime(timeFromId(itemId), understood) ? 'correct' : 'wrong';
	},
	answerLength: (itemId) => toGermanTime(timeFromId(itemId)).everyday.length,
	thresholds: SRS.time,
	// Time phrases are built up word by word ("fünf" … "fünf nach" … "fünf nach halb fünf"),
	// so wait longer before trusting an unfinished one.
	settleMs: 900,
	options: { analog: true, digital: true }
};

/** Practising the time: an item is a time of day, shown on a clock and said in German. */
export class TimePractice extends Practice {
	readonly time = $derived(this.item === null ? null : timeFromId(this.item));
	/** The current time written out in German. */
	readonly german = $derived(this.time === null ? null : toGermanTime(this.time));
	/** The clock face the current time is shown on. */
	face = $state<ClockFace>('digital');

	constructor(store: ProgressStore, random: () => number = Math.random) {
		super(store, subject);
		this.random = random;
	}

	private readonly random: () => number;

	/** Switches a clock face on or off. One always stays on. */
	override async setOption(key: string, value: boolean): Promise<void> {
		const others = FACES.filter((face) => face !== key && this.options[face]);
		if (!value && others.length === 0) return;
		await super.setOption(key, value);
		// Do not leave the current time on a face that was just switched off.
		if (!this.options[this.face]) this.face = others[0];
	}

	protected override prepare(): void {
		const enabled = FACES.filter((face) => this.options[face]);
		this.face = enabled[Math.floor(this.random() * enabled.length)] ?? 'digital';
	}
}
