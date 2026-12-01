<script lang="ts">
	import PracticeView from '#lib/components/practice/PracticeView.svelte';
	import { NumbersPractice } from '#lib/modules/numbers/session.svelte.ts';
	import { toGerman, toGermanYear } from '#lib/german/numbers.ts';
	import { getSet } from '#lib/modules/numbers/sets.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const practice = new NumbersPractice(getProgressStore());

	/** The year reading of a number, where the Years drill is on and it differs. */
	function yearReading(n: number): string {
		if (!practice.enabledSets.includes('years') || !getSet('years')?.contains(n)) return '';
		const asYear = toGermanYear(n);
		return asYear === toGerman(n) ? '' : asYear;
	}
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

	{#snippet recap(itemId)}
		{@const n = Number(itemId)}
		<span><strong class="tabular-nums">{n}</strong> <strong lang="de">{toGerman(n)}</strong></span>
		{#if yearReading(n)}
			<span class="text-surface-600-400 text-sm">as a year: {yearReading(n)}</span>
		{/if}
	{/snippet}

	{#snippet answer()}
		<p class="h3">{practice.word}</p>
		{#if practice.yearWord}
			<p>As a year: <strong>{practice.yearWord}</strong></p>
		{/if}
	{/snippet}
</PracticeView>
