/**
 * Speaks German text aloud. Two kinds of voice:
 *
 * - system: the browser's speech synthesis, with whichever German voices the
 *   device has installed.
 * - neural: a Piper voice model that runs inside the browser. It is downloaded
 *   once (tens of megabytes), kept in the browser's storage, and sounds the
 *   same on every device.
 */

export interface NeuralVoice {
	id: string;
	label: string;
	megabytes: number;
	/** Path of the model in the voices repository, without ".onnx". */
	path: string;
}

/**
 * German Piper voices on offer; sizes are the one-off download.
 * The female voices are an older generation (16 kHz) than Thorsten (22 kHz).
 */
export const NEURAL_VOICES: NeuralVoice[] = [
	{ id: 'de_DE-thorsten-medium', label: 'Thorsten (male)', megabytes: 63, path: 'de/de_DE/thorsten/medium/de_DE-thorsten-medium' },
	{ id: 'de_DE-thorsten-high', label: 'Thorsten, high quality, slower (male)', megabytes: 114, path: 'de/de_DE/thorsten/high/de_DE-thorsten-high' },
	{ id: 'de_DE-kerstin-low', label: 'Kerstin (female)', megabytes: 63, path: 'de/de_DE/kerstin/low/de_DE-kerstin-low' },
	{ id: 'de_DE-ramona-low', label: 'Ramona (female)', megabytes: 63, path: 'de/de_DE/ramona/low/de_DE-ramona-low' }
];

/** The voice used unless another was chosen. */
const DEFAULT_CHOICE = 'neural:de_DE-kerstin-low';
/** The device's own German voice: the fallback while a neural voice loads or if it fails. */
export const DEVICE_CHOICE = 'system';
/** Chrome's online German voice, offered where the browser has it. */
export const GOOGLE_CHOICE = 'system:google';
const STORAGE_KEY = 'deutsch-pizza:v1:speaker';

/** A loaded neural voice. */
interface NeuralSession {
	render(text: string): Promise<Blob>;
}

export class Speaker {
	/** False in browsers without speech synthesis. Neural voices do not need it. */
	readonly supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
	speaking = $state(false);
	/** German voices installed on this device. */
	private systemVoices = $state<SpeechSynthesisVoice[]>([]);
	/** The chosen voice: "system" for the device voice, "system:google", or "neural:<voice id>". */
	choice = $state(DEFAULT_CHOICE);
	/** A neural voice is being downloaded or loaded. */
	loading = $state(false);
	/** 0–1 while a neural voice downloads. */
	loadProgress = $state(0);
	/** Why the neural voice could not be used; the system voice speaks instead. */
	error = $state('');

	private session: NeuralSession | null = null;
	private sessionVoice = '';
	private audio: HTMLAudioElement | null = null;
	/** Rendered neural audio per sentence, so a repeated line plays at once. */
	private clips = new Map<string, string>();
	/** Counts requests, so a superseded one does not play or clear the state. */
	private turn = 0;
	/** The voice was set by the page, not chosen by the learner. */
	private fixed = false;

	/**
	 * With `voice`, that voice is always used: nothing is read from or saved to
	 * the learner's choice. Without it, the remembered choice applies.
	 */
	constructor(options: { voice?: string } = {}) {
		if (typeof window === 'undefined') return;
		if (this.supported) {
			this.readSystemVoices();
			// Voices load after the page; the list is empty until then.
			speechSynthesis.addEventListener('voiceschanged', this.readSystemVoices);
		}
		if (options.voice) {
			this.choice = options.voice;
			this.fixed = true;
		} else try {
			const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
			if (typeof saved?.choice === 'string') {
				// Anything that is not a neural voice on offer means the device voice.
				this.choice = saved.choice;
				if (!this.neuralId && this.choice !== GOOGLE_CHOICE) this.choice = DEVICE_CHOICE;
			}
		} catch {
			// Keep the default voice.
		}
		// Start fetching the voice at once, so it is on the device before the first order.
		if (this.neuralId) void this.loadNeural(this.neuralId);
	}

	private get neuralId(): string | null {
		const id = this.choice.startsWith('neural:') ? this.choice.slice(7) : null;
		return id && NEURAL_VOICES.some((voice) => voice.id === id) ? id : null;
	}

	private readSystemVoices = (): void => {
		this.systemVoices = speechSynthesis
			.getVoices()
			.filter((voice) => voice.lang.toLowerCase().startsWith('de'));
	};

	/** The device voice: Anna where there is one (Apple devices), else the best German voice installed. */
	/** Chrome's "Google Deutsch" voice, or null in browsers without it. */
	readonly googleVoice = $derived(
		this.systemVoices.find((voice) => voice.name.startsWith('Google Deutsch')) ?? null
	);

	readonly deviceVoice = $derived.by((): SpeechSynthesisVoice | null => {
		const voices = this.systemVoices;
		return (
			voices.find((voice) => voice.name.startsWith('Anna')) ??
			voices.find((voice) => voice.lang === 'de-DE' && voice.localService) ??
			voices.find((voice) => voice.lang === 'de-DE') ??
			voices[0] ??
			null
		);
	});

	/** Chooses a voice and remembers it on this device. A neural voice starts downloading. */
	select(choice: string): void {
		this.cancel();
		this.choice = choice;
		this.error = '';
		if (!this.fixed) try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify({ choice }));
		} catch {
			// Not remembered; still used now.
		}
		if (this.neuralId) void this.loadNeural(this.neuralId);
	}

	private async loadNeural(voiceId: string): Promise<void> {
		if (this.sessionVoice === voiceId && this.session) return;
		this.loading = true;
		this.loadProgress = 0;
		this.error = '';
		try {
			// Loaded only when a neural voice is wanted: the runtime is large.
			const { PiperVoice } = await import('./piper.ts');
			const voice = NEURAL_VOICES.find((item) => item.id === voiceId)!;
			const session = await PiperVoice.load(voice.path, (fraction) => (this.loadProgress = fraction));
			// Another voice may have been chosen while this one loaded.
			if (this.neuralId !== voiceId) return;
			for (const url of this.clips.values()) URL.revokeObjectURL(url);
			this.clips.clear();
			this.session = session;
			this.sessionVoice = voiceId;
		} catch (error) {
			console.warn('Neural voice failed to load', error);
			if (this.neuralId === voiceId) {
				this.error = 'The neural voice could not be loaded. Using the device voice instead.';
			}
		} finally {
			if (this.neuralId === voiceId || this.neuralId === null) this.loading = false;
		}
	}

	/** Says the text, replacing anything still being said. */
	speak(text: string): void {
		if (text.trim() === '') return;
		this.cancel();
		const turn = this.turn;
		const session = this.neuralId && this.sessionVoice === this.neuralId ? this.session : null;
		if (session) void this.speakNeural(session, text, turn);
		else this.speakSystem(text, turn);
	}

	private speakSystem(text: string, turn: number): void {
		if (!this.supported) return;
		const utterance = new SpeechSynthesisUtterance(text);
		utterance.lang = 'de-DE';
		const voice = (this.choice === GOOGLE_CHOICE && this.googleVoice) || this.deviceVoice;
		if (voice) utterance.voice = voice;
		utterance.rate = 0.95;
		utterance.onstart = () => {
			if (turn === this.turn) this.speaking = true;
		};
		utterance.onend = utterance.onerror = () => {
			if (turn === this.turn) this.speaking = false;
		};
		speechSynthesis.speak(utterance);
	}

	private async speakNeural(session: NeuralSession, text: string, turn: number): Promise<void> {
		// "Speaking" from the start: rendering takes a moment, and the microphone should already wait.
		this.speaking = true;
		try {
			let url = this.clips.get(text);
			if (!url) {
				url = URL.createObjectURL(await session.render(text));
				this.clips.set(text, url);
			}
			if (turn !== this.turn) return;
			const audio = new Audio(url);
			this.audio = audio;
			audio.onended = audio.onerror = () => {
				if (turn === this.turn) this.speaking = false;
			};
			await audio.play();
		} catch (error) {
			console.warn('Neural voice failed to speak', error);
			if (turn !== this.turn) return;
			this.speaking = false;
			this.speakSystem(text, turn);
		}
	}

	cancel(): void {
		this.turn += 1;
		if (this.supported) speechSynthesis.cancel();
		this.audio?.pause();
		this.audio = null;
		this.speaking = false;
	}

	destroy(): void {
		this.cancel();
		if (this.supported) speechSynthesis.removeEventListener('voiceschanged', this.readSystemVoices);
		for (const url of this.clips.values()) URL.revokeObjectURL(url);
		this.clips.clear();
	}
}
