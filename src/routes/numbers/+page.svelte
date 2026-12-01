<script lang="ts">
	import PracticeView from '#lib/components/practice/PracticeView.svelte';
	import { NumbersPractice } from '#lib/modules/numbers/session.svelte.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const practice = new NumbersPractice(getProgressStore());
</script>

<PracticeView
	{practice}
	title="Numbers"
	german="Zahlen"
	statsHref="/numbers/stats"
	noun="number"
	setsHeading="Number sets"
	spoken={practice.word}
>
	{#snippet prompt()}
		<p class="font-mono text-7xl font-bold tabular-nums sm:text-9xl">{practice.current}</p>
	{/snippet}

	{#snippet answer()}
		<p class="h3">{practice.word}</p>
		{#if practice.yearWord}
			<p>As a year: <strong>{practice.yearWord}</strong></p>
		{/if}
	{/snippet}
</PracticeView>
