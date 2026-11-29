<script lang="ts">
	/**
	 * Recognition test for the spelling module: shows each letter, records what
	 * the browser's speech recognition returns when its German name is spoken,
	 * and marks whether the alias table in alphabet.ts already covers it.
	 * A development tool, not linked from the landing page.
	 */
	import { onMount } from 'svelte';
	import MicStatus from '#lib/components/MicStatus.svelte';
	import { ALPHABET, matchLetter, normalizeHeard } from '#lib/german/alphabet.ts';
	import { SpeechListener } from '#lib/speech/recognizer.svelte.ts';

	const STORAGE_KEY = 'deutsch-pizza:lab:letters';
	const SAMPLES_PER_LETTER = 3;

	/** One utterance: every guess the recogniser gave, best first. Empty = nothing was heard. */
	type Sample = string[];

	const listener = new SpeechListener();
	listener.alternatives = 5;

	let samples = $state<Record<string, Sample[]>>({});
	let index = $state(0);

	const letter = $derived(ALPHABET[Math.min(index, ALPHABET.length - 1)]);
	const finished = $derived(index >= ALPHABET.length);
	const taken = $derived(samples[letter.symbol]?.length ?? 0);

	/** A sample counts as recognised if any of its guesses maps to the letter. */
	function recognised(symbol: string, sample: Sample): boolean {
		return sample.some((guess) => matchLetter(guess)?.symbol === symbol);
	}

	const summary = $derived(
		ALPHABET.map((entry) => {
			const list = samples[entry.symbol] ?? [];
			return {
				...entry,
				samples: list,
				hits: list.filter((sample) => recognised(entry.symbol, sample)).length
			};
		})
	);
	const totalSamples = $derived(summary.reduce((sum, row) => sum + row.samples.length, 0));
	const totalHits = $derived(summary.reduce((sum, row) => sum + row.hits, 0));

	function save() {
		localStorage.setItem(STORAGE_KEY, JSON.stringify({ samples, index }));
	}

	function record(sample: Sample) {
		if (finished) return;
		const symbol = letter.symbol;
		samples[symbol] = [...(samples[symbol] ?? []), sample];
		if (samples[symbol].length >= SAMPLES_PER_LETTER) index += 1;
		save();
	}

	function go(to: number) {
		index = Math.max(0, Math.min(ALPHABET.length, to));
		save();
	}

	function redo() {
		delete samples[letter.symbol];
		save();
	}

	function reset() {
		if (!confirm('Delete all recorded samples and start again?')) return;
		samples = {};
		index = 0;
		save();
	}

	const report = $derived(
		[
			`Letter recognition test — ${totalHits} of ${totalSamples} samples recognised`,
			`Browser: ${navigator.userAgent}`,
			'',
			...summary.map((row) => {
				const heard = row.samples
					.map((sample) => (sample.length === 0 ? '(nothing)' : sample.join(' | ')))
					.join('  //  ');
				return `${row.symbol} (${row.name}) ${row.hits}/${row.samples.length}: ${heard}`;
			})
		].join('\n')
	);

	let copied = $state(false);
	async function copy() {
		await navigator.clipboard.writeText(report);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}

	onMount(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
			if (saved) {
				samples = saved.samples ?? {};
				index = saved.index ?? 0;
			}
		} catch {
			// Start empty.
		}
		listener.onspeech = (alternatives, isFinal) => {
			if (isFinal) record(alternatives);
		};
		void listener.init(true);
		return () => listener.destroy();
	});
</script>

<svelte:head>
	<title>Letter recognition test · Deutsch Pizza</title>
</svelte:head>

<header class="space-y-2">
	<h1 class="h2">Letter recognition test</h1>
	<p class="opacity-60">
		Say the German name of each letter {SAMPLES_PER_LETTER} times, with a short pause between. The page
		records what the browser hears, to find out which letters it recognises reliably.
	</p>
</header>

<MicStatus
	{listener}
	hint="Listening… say the letter's name"
	onenabledchange={(on) => (on ? listener.start() : listener.stop())}
/>

<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-start">
	<section class="card border-surface-200-800 space-y-6 border-2 p-6 text-center">
		{#if finished}
			<p class="h2">Done</p>
			<p class="opacity-60">
				{totalHits} of {totalSamples} samples were recognised. Copy the results and send them over.
			</p>
		{:else}
			<p class="opacity-60">
				Letter {index + 1} of {ALPHABET.length} · sample {taken + 1} of {SAMPLES_PER_LETTER}
			</p>
			<p class="font-mono text-8xl font-bold">{letter.symbol}</p>
			<p>say: <strong>{letter.name}</strong></p>
			<p class="min-h-6 truncate opacity-60" role="status">
				{listener.status === 'listening' && listener.heard ? `Heard: “${listener.heard}”` : ''}
			</p>
		{/if}

		<div class="flex flex-wrap justify-center gap-2">
			{#if !finished}
				<button type="button" class="btn preset-tonal" onclick={() => record([])}>
					Nothing was heard
				</button>
				<button type="button" class="btn preset-tonal" disabled={taken === 0} onclick={redo}>
					Redo letter
				</button>
			{/if}
			<button type="button" class="btn preset-tonal" disabled={index === 0} onclick={() => go(index - 1)}>
				Back
			</button>
			{#if !finished}
				<button type="button" class="btn preset-tonal" onclick={() => go(index + 1)}>Skip</button>
			{/if}
		</div>

		<div class="flex flex-wrap justify-center gap-2">
			<button
				type="button"
				class="btn preset-filled-primary-500"
				disabled={totalSamples === 0}
				onclick={copy}
			>
				{copied ? 'Copied' : 'Copy results'}
			</button>
			<button
				type="button"
				class="btn preset-outlined-secondary-500"
				disabled={totalSamples === 0}
				onclick={reset}
			>
				Start again
			</button>
		</div>
	</section>

	<section class="space-y-3" aria-labelledby="results-heading">
		<h2 id="results-heading" class="h4">
			What was heard
			{#if totalSamples > 0}
				<span class="text-base font-normal opacity-60">
					· {totalHits} of {totalSamples} recognised
				</span>
			{/if}
		</h2>
		<div class="table-wrap">
			<table class="table">
				<thead>
					<tr>
						<th>Letter</th>
						<th>Name</th>
						<th>Heard (best guess, then others)</th>
						<th class="text-right">Recognised</th>
					</tr>
				</thead>
				<tbody>
					{#each summary as row, rowIndex (row.symbol)}
						<tr class={rowIndex === index ? 'preset-tonal-primary' : ''}>
							<td class="font-mono text-lg font-bold">{row.symbol}</td>
							<td>{row.name}</td>
							<td>
								{#each row.samples as sample, sampleIndex (sampleIndex)}
									<p>
										{recognised(row.symbol, sample) ? '✓' : '✗'}
										{#if sample.length === 0}
											<span class="opacity-60">nothing heard</span>
										{:else}
											<strong>{normalizeHeard(sample[0]) || sample[0]}</strong>
											{#if sample.length > 1}
												<span class="opacity-60">
													· {sample.slice(1).map((guess) => normalizeHeard(guess) || guess).join(' · ')}
												</span>
											{/if}
										{/if}
									</p>
								{/each}
							</td>
							<td class="text-right">
								{row.samples.length === 0 ? '–' : `${row.hits} of ${row.samples.length}`}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
</div>
