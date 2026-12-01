<script lang="ts">
	import PracticeView from '#lib/components/practice/PracticeView.svelte';
	import { PricesPractice, sayAmount, writeAmount } from '#lib/modules/prices/session.svelte.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const practice = new PricesPractice(getProgressStore());
</script>

<PracticeView
	{practice}
	title="Prices and measures"
	german="Preise und Mengen"
	statsHref="/prices/stats"
	noun="amount"
	setsHeading="Sets"
	questionHint="Say it in German, or type it in words"
	spoken={practice.german}
>
	{#snippet prompt()}
		<p class="h5" lang="de">{practice.amount?.kind === 'price' ? 'Was kostet das?' : 'Wie viel ist das?'}</p>
		<p class="font-mono text-5xl font-bold tabular-nums sm:text-7xl">{practice.written}</p>
	{/snippet}

	{#snippet answer()}
		<p class="h3" lang="de">{practice.german}</p>
	{/snippet}

	{#snippet recap(itemId)}
		<span>
			<strong class="tabular-nums">{writeAmount(itemId)}</strong>
			<strong lang="de">{sayAmount(itemId)}</strong>
		</span>
	{/snippet}
</PracticeView>
