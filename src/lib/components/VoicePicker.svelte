<script lang="ts">
	import { DEVICE_CHOICE, GOOGLE_CHOICE, NEURAL_VOICES, type Speaker } from '#lib/speech/speaker.svelte.ts';

	interface Props {
		speaker: Speaker;
		/** A sentence to try the voice with. */
		sample: string;
	}

	let { speaker, sample }: Props = $props();

	const chosenNeural = $derived(NEURAL_VOICES.find((voice) => `neural:${voice.id}` === speaker.choice));
	const deviceName = $derived(speaker.deviceVoice?.name.split(' (')[0] ?? null);
</script>

<section class="space-y-3" aria-labelledby="voice-heading">
	<h2 id="voice-heading" class="h5">Voice</h2>
	<label class="label">
		<span class="sr-only">Voice of the employee</span>
		<select
			class="select"
			value={speaker.choice}
			onchange={(event) => speaker.select(event.currentTarget.value)}
		>
			{#each NEURAL_VOICES as voice (voice.id)}
				<option value="neural:{voice.id}">{voice.label} · {voice.megabytes} MB</option>
			{/each}
			{#if speaker.googleVoice || speaker.choice === GOOGLE_CHOICE}
				<option value={GOOGLE_CHOICE}>Google Deutsch (online)</option>
			{/if}
			<option value={DEVICE_CHOICE}>
				{deviceName ? `${deviceName} (device voice)` : 'Device voice'}
			</option>
		</select>
	</label>

	<div class="flex flex-wrap items-center gap-3">
		<button type="button" class="btn btn-sm preset-tonal" onclick={() => speaker.speak(sample)}>
			Test voice
		</button>
		<p class="text-surface-600-400 min-w-0 text-sm" role="status">
			{#if speaker.loading}
				{speaker.loadProgress > 0 && speaker.loadProgress < 1
					? `Downloading voice… ${Math.round(speaker.loadProgress * 100)}%`
					: 'Loading voice…'}
			{:else if speaker.error}
				{speaker.error}
			{:else if chosenNeural}
				Ready. Kept in this browser.
			{/if}
		</p>
	</div>

	<p class="text-surface-600-400 text-sm">
		{#if chosenNeural}
			Downloaded once ({chosenNeural.megabytes} MB) from Hugging Face, then it runs on your device.
			Until it is ready{deviceName ? `, ${deviceName} speaks` : ', the device voice speaks'}.
		{:else if !speaker.deviceVoice}
			This device has no German voice installed.
		{/if}
	</p>
</section>
