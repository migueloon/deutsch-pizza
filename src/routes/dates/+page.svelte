<script lang="ts">
	import PracticeView from '#lib/components/practice/PracticeView.svelte';
	import { toGermanDate, writeDate } from '#lib/german/dates.ts';
	import { DatesPractice } from '#lib/modules/dates/session.svelte.ts';
	import { dateFromId } from '#lib/modules/dates/sets.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const practice = new DatesPractice(getProgressStore());
</script>

<PracticeView
	{practice}
	title="Dates"
	german="Datum"
	statsHref="/dates/stats"
	noun="date"
	setsHeading="Date sets"
	questionHint="Say it in German, or type it in words"
	spoken={practice.german?.nominative}
>
	{#snippet prompt()}
		<p class="h5" lang="de">
			{practice.date?.month === undefined ? 'Der Wievielte?' : 'Der Wievielte ist heute?'}
		</p>
		<p class="font-mono text-5xl font-bold tabular-nums sm:text-7xl">{practice.written}</p>
	{/snippet}

	{#snippet answer()}
		{#if practice.german}
			<p class="h3" lang="de">{practice.german.nominative}</p>
			<p lang="de">
				{practice.german.dative}{#if practice.german.numeric}
					<span class="text-surface-600-400"> · {practice.german.numeric}</span>{/if}
			</p>
		{/if}
	{/snippet}

	{#snippet recap(itemId)}
		{@const date = dateFromId(itemId)}
		<span>
			<strong class="tabular-nums">{writeDate(date)}</strong>
			<strong lang="de">{toGermanDate(date).nominative}</strong>
		</span>
		<span class="text-surface-600-400 text-sm" lang="de">{toGermanDate(date).dative}</span>
	{/snippet}
</PracticeView>
