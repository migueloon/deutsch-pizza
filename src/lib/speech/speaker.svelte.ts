/** Speaks German text aloud with the browser's speech synthesis. */
export class Speaker {
	/** False in browsers without speech synthesis. */
	readonly supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
	speaking = $state(false);

	private voice: SpeechSynthesisVoice | null = null;

	constructor() {
		if (!this.supported) return;
		this.chooseVoice();
		// Voices load after the page; the list is empty until then.
		speechSynthesis.addEventListener('voiceschanged', this.chooseVoice);
	}

	private chooseVoice = (): void => {
		const german = speechSynthesis.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith('de'));
		// Prefer Germany's German, and a voice that runs on the device.
		this.voice =
			german.find((voice) => voice.lang === 'de-DE' && voice.localService) ??
			german.find((voice) => voice.lang === 'de-DE') ??
			german[0] ??
			null;
	};

	/** Says the text, replacing anything still being said. */
	speak(text: string): void {
		if (!this.supported || text.trim() === '') return;
		speechSynthesis.cancel();
		const utterance = new SpeechSynthesisUtterance(text);
		utterance.lang = 'de-DE';
		if (this.voice) utterance.voice = this.voice;
		utterance.rate = 0.95;
		utterance.onstart = () => (this.speaking = true);
		utterance.onend = utterance.onerror = () => (this.speaking = false);
		speechSynthesis.speak(utterance);
	}

	cancel(): void {
		if (!this.supported) return;
		speechSynthesis.cancel();
		this.speaking = false;
	}

	destroy(): void {
		if (!this.supported) return;
		this.cancel();
		speechSynthesis.removeEventListener('voiceschanged', this.chooseVoice);
	}
}
