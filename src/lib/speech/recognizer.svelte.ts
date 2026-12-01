/**
 * Hands-free German speech recognition on top of the browser's Web Speech API,
 * with the microphone permission exposed as a state the UI can render.
 */

export type MicStatus =
	/** Not checked yet. */
	| 'unknown'
	/** This browser has no speech recognition (e.g. Firefox). */
	| 'unsupported'
	/** Permission has not been granted yet; the user must press a button. */
	| 'prompt'
	/** Permission was refused in the browser. */
	| 'denied'
	/** Allowed, but switched off by the user. */
	| 'off'
	| 'listening'
	/** No microphone, or the recognition service failed. See `error`. */
	| 'error';

export type SpeechHandler = (alternatives: string[], isFinal: boolean) => void;

// Minimal typings: the Web Speech API is not in every TypeScript DOM library.
interface RecognitionAlternative {
	transcript: string;
}
interface RecognitionResult {
	readonly length: number;
	readonly isFinal: boolean;
	[index: number]: RecognitionAlternative;
}
interface RecognitionEvent {
	readonly resultIndex: number;
	readonly results: { readonly length: number; [index: number]: RecognitionResult };
}
interface Recognition {
	lang: string;
	continuous: boolean;
	interimResults: boolean;
	maxAlternatives: number;
	onresult: ((event: RecognitionEvent) => void) | null;
	onerror: ((event: { error: string }) => void) | null;
	onend: (() => void) | null;
	onstart: (() => void) | null;
	onaudiostart: (() => void) | null;
	onaudioend: (() => void) | null;
	onspeechstart: (() => void) | null;
	onspeechend: (() => void) | null;
	start(): void;
	abort(): void;
}
type RecognitionConstructor = new () => Recognition;

function getRecognitionConstructor(): RecognitionConstructor | null {
	if (typeof window === 'undefined') return null;
	const w = window as unknown as {
		SpeechRecognition?: RecognitionConstructor;
		webkitSpeechRecognition?: RecognitionConstructor;
	};
	return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** How long to wait before hearing again after an answer, so its tail is not heard as the next one. */
const RENEW_DELAY_MS = 300;
/**
 * A healthy session reports something at least every 15 seconds (Chrome ends
 * it after 8 s without speech, or 15 s of silence after speech). Longer than
 * this without any event means it has stalled.
 */
const STALL_AFTER_MS = 20_000;
const LOG_SIZE = 60;

export interface LogEntry {
	/** Clock time, hh:mm:ss.mmm. */
	time: string;
	event: string;
	detail: string;
}

export class SpeechListener {
	status = $state<MicStatus>('unknown');
	/** The most recent phrase heard, for display. */
	heard = $state('');
	error = $state('');
	/** The latest recogniser events, newest last, for finding out why hearing stopped. */
	log = $state.raw<LogEntry[]>([]);

	onspeech: SpeechHandler | null = null;
	/** How many guesses the recogniser returns per utterance. Set before listening starts. */
	alternatives = 3;

	private recognition: Recognition | null = null;
	/** True while we want the recogniser running; it stops by itself after silence. */
	private wanted = false;
	private restartTimer: ReturnType<typeof setTimeout> | null = null;
	private failures = 0;
	/** Results up to this index were already used as an answer. */
	private consumedIndex = -1;
	private latestIndex = -1;
	private permission: PermissionStatus | null = null;
	/** Hearing is paused for a moment although the microphone is switched on. */
	private suspended = false;
	private lastEventAt = 0;
	private watchdog: ReturnType<typeof setInterval> | null = null;

	/**
	 * Finds out whether speech can be used and starts listening if it is
	 * already permitted and `enabled`.
	 */
	async init(enabled: boolean): Promise<void> {
		if (!getRecognitionConstructor()) {
			this.status = 'unsupported';
			return;
		}
		let state: PermissionState = 'prompt';
		try {
			this.permission = await navigator.permissions.query({
				name: 'microphone' as PermissionName
			});
			state = this.permission.state;
			this.permission.onchange = () => this.onPermissionChange();
		} catch {
			// Browser cannot report the permission: ask through the button.
		}
		if (state === 'denied') this.status = 'denied';
		// Switched off: do not ask for a permission that is not wanted yet.
		else if (!enabled) this.status = 'off';
		else if (state === 'prompt') this.status = 'prompt';
		else this.start();
	}

	/** Switches listening on at the user's request (a click), asking for permission first if needed. */
	async enable(): Promise<void> {
		if (this.permission?.state === 'prompt') await this.requestPermission();
		else this.start();
	}

	/** Shows the browser's permission prompt (must be called from a click), then listens. */
	async requestPermission(): Promise<void> {
		this.error = '';
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			for (const track of stream.getTracks()) track.stop();
			this.start();
		} catch (error) {
			const name = error instanceof DOMException ? error.name : '';
			if (name === 'NotFoundError' || name === 'OverconstrainedError') {
				this.fail('No microphone was found on this device.');
			} else {
				this.status = 'denied';
			}
		}
	}

	start(): void {
		const Ctor = getRecognitionConstructor();
		if (!Ctor) return;
		this.wanted = true;
		this.error = '';
		this.failures = 0;
		this.status = 'listening';
		this.drop();
		this.run(Ctor);
		this.watchdog ??= setInterval(() => this.checkStall(), 5000);
	}

	/**
	 * Ends the current recognition session and begins a new one after a short
	 * pause. Called after each answer: the rest of that utterance is discarded,
	 * and the next answer gets a session of its own, which is what keeps Chrome's
	 * recogniser responsive over a long practice.
	 */
	renew(delayMs = RENEW_DELAY_MS): void {
		const Ctor = getRecognitionConstructor();
		if (!Ctor || !this.wanted || this.suspended) return;
		this.record('renew');
		this.drop();
		this.restartTimer = setTimeout(() => this.run(Ctor), delayMs);
	}

	/**
	 * Stops hearing for a moment, for example while the app itself speaks,
	 * without switching the microphone off.
	 */
	suspend(): void {
		if (this.status !== 'listening' || this.suspended) return;
		this.suspended = true;
		this.halt();
	}

	/** Hears again after `suspend`. */
	resume(): void {
		if (!this.suspended) return;
		this.suspended = false;
		if (this.status === 'listening') this.start();
	}

	/** Switches listening off at the user's request. */
	stop(): void {
		this.suspended = false;
		this.halt();
		if (this.status === 'listening') this.status = 'off';
	}

	/** Releases the microphone when leaving the page. */
	destroy(): void {
		this.halt();
		this.onspeech = null;
		if (this.permission) this.permission.onchange = null;
	}

	/**
	 * Marks everything heard so far as used, so the tail of an utterance that
	 * answered one question is not taken as the answer to the next.
	 */
	consume(): void {
		this.consumedIndex = this.latestIndex;
	}

	private halt(): void {
		this.wanted = false;
		if (this.watchdog) clearInterval(this.watchdog);
		this.watchdog = null;
		this.drop();
	}

	/** Ends the current session, if any, without deciding whether to listen again. */
	private drop(): void {
		if (this.restartTimer) clearTimeout(this.restartTimer);
		this.restartTimer = null;
		const recognition = this.recognition;
		this.recognition = null;
		if (recognition) {
			recognition.onresult = recognition.onerror = recognition.onend = null;
			recognition.onstart = recognition.onaudiostart = recognition.onaudioend = null;
			recognition.onspeechstart = recognition.onspeechend = null;
			recognition.abort();
		}
	}

	/** Starts over when the session has gone quiet without ending, which `onend` cannot catch. */
	private checkStall(): void {
		const Ctor = getRecognitionConstructor();
		if (!Ctor || !this.wanted || !this.recognition) return;
		if (Date.now() - this.lastEventAt < STALL_AFTER_MS) return;
		this.record('stalled', 'no events for 20 s; starting a new session');
		this.drop();
		this.run(Ctor);
	}

	private record(event: string, detail = ''): void {
		this.lastEventAt = Date.now();
		const now = new Date();
		const time = `${now.toTimeString().slice(0, 8)}.${String(now.getMilliseconds()).padStart(3, '0')}`;
		this.log = [...this.log.slice(-(LOG_SIZE - 1)), { time, event, detail }];
	}

	private fail(message: string): void {
		this.halt();
		this.error = message;
		this.status = 'error';
	}

	private onPermissionChange(): void {
		const state = this.permission?.state;
		if (state === 'denied') {
			this.halt();
			this.status = 'denied';
		} else if (state === 'prompt' && this.status !== 'listening' && this.status !== 'off') {
			this.status = 'prompt';
		} else if (state === 'granted' && (this.status === 'denied' || this.status === 'prompt')) {
			this.start();
		}
	}

	private run(Ctor: RecognitionConstructor): void {
		const recognition = new Ctor();
		recognition.lang = 'de-DE';
		recognition.continuous = true;
		recognition.interimResults = true;
		recognition.maxAlternatives = this.alternatives;
		this.consumedIndex = -1;
		this.latestIndex = -1;

		recognition.onstart = () => this.record('start');
		recognition.onaudiostart = () => this.record('audiostart');
		recognition.onaudioend = () => this.record('audioend');
		recognition.onspeechstart = () => this.record('speechstart');
		recognition.onspeechend = () => this.record('speechend');

		recognition.onresult = (event) => {
			for (let i = event.resultIndex; i < event.results.length; i++) {
				this.latestIndex = Math.max(this.latestIndex, i);
				const result = event.results[i];
				this.record(
					result.isFinal ? 'final' : 'interim',
					`#${i}${i <= this.consumedIndex ? ' (ignored: already used)' : ''} ${result[0]?.transcript.trim() ?? ''}`
				);
				if (i <= this.consumedIndex) continue;
				const alternatives: string[] = [];
				for (let a = 0; a < result.length; a++) {
					const text = result[a].transcript.trim();
					if (text) alternatives.push(text);
				}
				if (alternatives.length === 0) continue;
				this.heard = alternatives[0];
				this.onspeech?.(alternatives, result.isFinal);
			}
		};

		recognition.onerror = (event) => {
			this.record('error', event.error);
			switch (event.error) {
				case 'not-allowed':
				case 'service-not-allowed':
					this.halt();
					this.status = 'denied';
					break;
				case 'audio-capture':
					this.fail('No microphone was found on this device.');
					break;
				case 'network':
					this.fail('Speech recognition needs an internet connection and could not reach its service.');
					break;
				case 'language-not-supported':
					this.fail('This browser cannot recognise German speech.');
					break;
				default:
					// 'no-speech' and 'aborted' are routine; onend restarts.
					break;
			}
		};

		// The recogniser ends after a stretch of silence; keep it going.
		recognition.onend = () => {
			if (!this.wanted || this.recognition !== recognition) return;
			this.record('end');
			// Ending after a quiet stretch is normal; ending straight away is a failure.
			this.failures = Date.now() - startedAt < 1000 ? this.failures + 1 : 0;
			if (this.failures > 8) {
				this.fail('Speech recognition keeps stopping. Switch the microphone on again to retry.');
				return;
			}
			this.restartTimer = setTimeout(() => this.run(Ctor), this.failures > 3 ? 1000 : 250);
		};

		this.recognition = recognition;
		const startedAt = Date.now();
		this.record('begin');
		try {
			recognition.start();
		} catch {
			this.fail('Speech recognition could not be started.');
		}
	}
}
