import type { Grade } from '#lib/srs/types.ts';

/**
 * Short, quiet answer sounds, synthesised with the Web Audio API (no audio files).
 * Each grade has its own shape so it can be told apart without looking:
 *   fast  – two quick, bright rising notes
 *   ok    – two calmer rising notes
 *   slow  – one soft, longer note
 *   wrong – two low falling notes
 */

interface Note {
	/** Frequency in Hz. */
	hz: number;
	/** Start, in seconds after the sound begins. */
	at: number;
	/** Length in seconds. */
	length: number;
}

interface Sound {
	wave: OscillatorType;
	/** Peak volume, 0–1. Kept low: these are cues, not alerts. */
	volume: number;
	notes: Note[];
}

const SOUNDS: Record<Grade, Sound> = {
	fast: {
		wave: 'sine',
		volume: 0.07,
		notes: [
			{ hz: 1046.5, at: 0, length: 0.07 },
			{ hz: 1568, at: 0.06, length: 0.11 }
		]
	},
	ok: {
		wave: 'sine',
		volume: 0.07,
		notes: [
			{ hz: 523.25, at: 0, length: 0.09 },
			{ hz: 659.25, at: 0.09, length: 0.13 }
		]
	},
	slow: {
		wave: 'sine',
		volume: 0.06,
		notes: [{ hz: 440, at: 0, length: 0.22 }]
	},
	wrong: {
		wave: 'triangle',
		volume: 0.08,
		notes: [
			{ hz: 233.08, at: 0, length: 0.11 },
			{ hz: 174.61, at: 0.11, length: 0.17 }
		]
	}
};

let context: AudioContext | null = null;

function getContext(): AudioContext | null {
	if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null;
	context ??= new AudioContext();
	return context;
}

/**
 * Browsers keep audio suspended until the user has interacted with the page.
 * Call this from a click or key press so later sounds can play.
 */
export function unlockAudio(): void {
	const ctx = getContext();
	if (ctx?.state === 'suspended') void ctx.resume().catch(() => {});
}

/** Plays the sound for a grade. Silently does nothing if audio is unavailable or still locked. */
export function playFeedback(grade: Grade): void {
	const ctx = getContext();
	if (!ctx) return;
	if (ctx.state === 'suspended') {
		void ctx.resume().catch(() => {});
		return;
	}
	const sound = SOUNDS[grade];
	const start = ctx.currentTime + 0.01;
	for (const note of sound.notes) {
		const oscillator = ctx.createOscillator();
		const gain = ctx.createGain();
		oscillator.type = sound.wave;
		oscillator.frequency.value = note.hz;

		// Fast fade in and a smooth fade out, so there are no clicks.
		const from = start + note.at;
		const to = from + note.length;
		gain.gain.setValueAtTime(0.0001, from);
		gain.gain.exponentialRampToValueAtTime(sound.volume, from + 0.012);
		gain.gain.exponentialRampToValueAtTime(0.0001, to);

		oscillator.connect(gain).connect(ctx.destination);
		oscillator.start(from);
		oscillator.stop(to + 0.02);
	}
}
