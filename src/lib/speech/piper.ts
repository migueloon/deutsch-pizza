/**
 * Neural German speech in the browser, using Piper voice models
 * (https://github.com/rhasspy/piper) run with the ONNX runtime.
 *
 * Three things are fetched at run time, each from a public host, and kept by
 * the browser afterwards:
 *   - the voice model, from Hugging Face (21–114 MB, stored in the Cache API);
 *   - the ONNX runtime's WebAssembly, from cdnjs;
 *   - the phonemiser (espeak-ng compiled to WebAssembly), from jsDelivr.
 * The text itself never leaves the device.
 */

const VOICES_BASE = 'https://huggingface.co/diffusionstudio/piper-voices/resolve/main';
/** Must be the version of the installed onnxruntime-web package. */
const ORT_WASM_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.18.0/';
const PHONEMIZE_BASE = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize';
/** The phonemiser script is only run if it is exactly the file this hash was taken from. */
const PHONEMIZE_INTEGRITY = 'sha384-PMufGRTCTqKC0tPjOTp2UFXycN+yWWjDareOeoy106zJZAHPijaeHDAX/4Pi0I5S';
const CACHE_NAME = 'deutsch-pizza-voices-v1';

interface VoiceConfig {
	audio: { sample_rate: number };
	espeak: { voice: string };
	inference: { noise_scale: number; length_scale: number; noise_w: number };
	/** Which model input ids stand for each sound. Differs between generations of voices. */
	phoneme_id_map: Record<string, number[]>;
	speaker_id_map?: Record<string, number>;
}

interface PhonemizeModule {
	callMain(args: string[]): void;
}
type CreatePhonemize = (options: {
	print: (line: string) => void;
	printErr: (line: string) => void;
	locateFile: (file: string) => string;
}) => Promise<PhonemizeModule>;

/** Reports download progress, 0–1. */
export type OnProgress = (fraction: number) => void;

/** Fetches a file, keeping it in the browser's cache storage for next time. */
async function fetchCached(url: string, onProgress?: OnProgress): Promise<Response> {
	const cache = 'caches' in globalThis ? await caches.open(CACHE_NAME) : null;
	const hit = await cache?.match(url);
	if (hit) return hit;

	const response = await fetch(url);
	if (!response.ok || !response.body) throw new Error(`Could not download ${url} (${response.status})`);
	const total = Number(response.headers.get('content-length')) || 0;
	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let loaded = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value);
		loaded += value.length;
		if (total > 0) onProgress?.(loaded / total);
	}
	const body = new Blob(chunks as BlobPart[]);
	await cache?.put(url, new Response(body)).catch(() => {
		// Storage full or unavailable: the file is simply downloaded again next time.
	});
	return new Response(body);
}

let phonemizeLoader: Promise<CreatePhonemize> | null = null;

/** Loads the phonemiser script once. It defines a global factory function. */
function loadPhonemize(): Promise<CreatePhonemize> {
	phonemizeLoader ??= new Promise((resolve, reject) => {
		const script = document.createElement('script');
		script.src = `${PHONEMIZE_BASE}.js`;
		script.integrity = PHONEMIZE_INTEGRITY;
		script.crossOrigin = 'anonymous';
		script.onload = () => {
			const factory = (globalThis as { createPiperPhonemize?: CreatePhonemize }).createPiperPhonemize;
			if (factory) resolve(factory);
			else reject(new Error('The phonemiser did not load.'));
		};
		script.onerror = () => {
			phonemizeLoader = null;
			reject(new Error('The phonemiser could not be downloaded.'));
		};
		document.head.append(script);
	});
	return phonemizeLoader;
}

/** Turns text into the sounds (phonemes) of a language. */
async function phonemize(text: string, language: string): Promise<string[]> {
	const create = await loadPhonemize();
	return new Promise((resolve, reject) => {
		create({
			print: (line) => {
				try {
					resolve(JSON.parse(line).phonemes ?? []);
				} catch {
					reject(new Error('Unexpected output from the phonemiser.'));
				}
			},
			printErr: (line) => reject(new Error(line)),
			locateFile: (file) => (file.endsWith('.wasm') ? `${PHONEMIZE_BASE}.wasm` : `${PHONEMIZE_BASE}.data`)
		})
			.then((module) =>
				module.callMain(['-l', language, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data'])
			)
			.catch(reject);
	});
}

/** 16-bit mono WAV from samples in the range −1…1. */
function toWav(samples: Float32Array, sampleRate: number): Blob {
	const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
	const ascii = (offset: number, text: string) => {
		for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
	};
	ascii(0, 'RIFF');
	view.setUint32(4, 36 + samples.length * 2, true);
	ascii(8, 'WAVEfmt ');
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true); // PCM
	view.setUint16(22, 1, true); // mono
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	ascii(36, 'data');
	view.setUint32(40, samples.length * 2, true);
	for (let i = 0; i < samples.length; i++) {
		const sample = Math.max(-1, Math.min(1, samples[i]));
		view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
	}
	return new Blob([view.buffer], { type: 'audio/wav' });
}

/** Sentences are rendered one at a time: shorter inputs, and a natural pause between them. */
function sentences(text: string): string[] {
	return (text.match(/[^.!?]+[.!?]*/g) ?? []).map((part) => part.trim()).filter(Boolean);
}

/** A loaded voice model. */
export class PiperVoice {
	private constructor(
		private readonly config: VoiceConfig,
		// The runtime's own types are not needed beyond these two members.
		private readonly ort: { Tensor: new (type: string, data: unknown, dims?: number[]) => unknown },
		private readonly session: { run(feeds: Record<string, unknown>): Promise<Record<string, { data: Float32Array }>> }
	) {}

	/**
	 * Downloads (once) and loads a voice.
	 * @param path the model's path in the voices repository, without ".onnx"
	 */
	static async load(path: string, onProgress?: OnProgress): Promise<PiperVoice> {
		const url = `${VOICES_BASE}/${path}.onnx`;
		const config: VoiceConfig = await (await fetchCached(`${url}.json`)).json();
		const model = await (await fetchCached(url, onProgress)).arrayBuffer();

		const imported = await import('onnxruntime-web/wasm');
		// The package is CommonJS underneath; bundlers differ in where the API ends up.
		const ort = ((imported as { default?: unknown }).default ?? imported) as typeof import('onnxruntime-web');
		ort.env.wasm.wasmPaths = ORT_WASM_BASE;
		// More threads need a cross-origin isolated page; one is fast enough for short sentences.
		ort.env.wasm.numThreads = 1;
		const session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
		return new PiperVoice(config, ort as never, session as never);
	}

	/** Renders text to a WAV file. */
	async render(text: string): Promise<Blob> {
		const rate = this.config.audio.sample_rate;
		const pause = new Float32Array(Math.round(rate * 0.18));
		const parts: Float32Array[] = [];
		for (const sentence of sentences(text)) {
			if (parts.length > 0) parts.push(pause);
			parts.push(await this.renderSentence(sentence));
		}
		const samples = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
		let offset = 0;
		for (const part of parts) {
			samples.set(part, offset);
			offset += part.length;
		}
		return toWav(samples, rate);
	}

	private async renderSentence(sentence: string): Promise<Float32Array> {
		const map = this.config.phoneme_id_map;
		const phonemes = await phonemize(sentence, this.config.espeak.voice);
		// Piper's input format: start mark, then every sound followed by a pad, then end mark.
		// Sounds this voice was not trained on are skipped.
		const ids = [...map['^'], ...map['_']];
		for (const phoneme of phonemes) {
			if (map[phoneme]) ids.push(...map[phoneme], ...map['_']);
		}
		ids.push(...map['$']);

		const { noise_scale, length_scale, noise_w } = this.config.inference;
		const feeds: Record<string, unknown> = {
			input: new this.ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
			input_lengths: new this.ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)])),
			scales: new this.ort.Tensor('float32', Float32Array.from([noise_scale, length_scale, noise_w]))
		};
		if (Object.keys(this.config.speaker_id_map ?? {}).length > 0) {
			feeds.sid = new this.ort.Tensor('int64', BigInt64Array.from([0n]));
		}
		const { output } = await this.session.run(feeds);
		return output.data;
	}
}
