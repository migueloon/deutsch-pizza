<script lang="ts">
	import { Switch } from '@skeletonlabs/skeleton-svelte';
	import ChoiceButtons from '#lib/components/practice/ChoiceButtons.svelte';
	import PracticeView from '#lib/components/practice/PracticeView.svelte';
	import { VocabularyPractice } from '#lib/modules/vocabulary/session.svelte.ts';
	import { parseItem, wordsMeaning } from '#lib/modules/vocabulary/sets.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const practice = new VocabularyPractice(getProgressStore());

	/** Meanings already tried and wrong for this word. */
	let tried = $state<string[]>([]);

	$effect(() => {
		void practice.item;
		tried = [];
	});

	function choose(english: string) {
		if (practice.paused || practice.phase === 'correct' || !practice.word) return;
		if (english !== practice.word.english) tried.push(english);
		practice.choose(english);
	}

	const directions = [
		{ id: 'recognise', label: 'Understand', description: 'Read the German, tap the meaning' },
		{ id: 'produce', label: 'Say it', description: 'See the meaning, give the German' }
	];
	const directionsOn = $derived(directions.filter((item) => practice.options[item.id]).length);
	/** The German for the current meaning, synonyms included. */
	const german = $derived(practice.accepted.map((word) => word.german).join(' / '));
</script>

<PracticeView
	{practice}
	title="Vocabulary"
	german="Wortschatz"
	statsHref="/vocabulary/stats"
	noun="word"
	setsHeading="Words"
	drillsHeading="Nouns by topic"
	inputActive={practice.direction === 'r'}
	questionHint={practice.direction === 'r' ? 'What does it mean?' : 'Say it in German, or type it'}
	revealedHint={practice.direction === 'r' ? 'Tap it to continue' : 'Say or type it to continue'}
	micHint="Listening… say the German word when a meaning is shown"
	spoken={practice.word?.german}
>
	{#snippet prompt()}
		{#if practice.word}
			{#if practice.direction === 'r'}
				<p class="text-4xl font-bold break-words sm:text-6xl" lang="de">{practice.word.german}</p>
			{:else}
				<div class="space-y-2">
					<p class="text-3xl font-bold break-words sm:text-5xl">{practice.word.english}</p>
					<p class="text-surface-600-400">Auf Deutsch?</p>
				</div>
			{/if}
		{/if}
	{/snippet}

	{#snippet answer()}
		{#if practice.word}
			<p class="h3" lang="de">{german}</p>
			<p>{practice.word.english}</p>
		{/if}
	{/snippet}

	{#snippet recap(itemId)}
		{@const word = parseItem(itemId)?.word}
		{#if word}
			<strong lang="de">{wordsMeaning(word.english).map((item) => item.german).join(' / ')}</strong>
			<span class="text-surface-600-400 text-sm">{word.english}</span>
		{/if}
	{/snippet}

	{#snippet input()}
		<ChoiceButtons
			choices={practice.choices.map((english) => ({ id: english, label: english }))}
			{tried}
			locked={practice.phase === 'correct'}
			layout="stacked"
			onchoose={choose}
		/>
	{/snippet}

	{#snippet settings()}
		<section class="space-y-3" aria-labelledby="directions-heading">
			<h2 id="directions-heading" class="h5">Direction</h2>
			<ul class="grid grid-cols-[minmax(0,1fr)] gap-x-6 sm:grid-cols-2 lg:grid-cols-1">
				{#each directions as item (item.id)}
					{@const isOn = practice.options[item.id]}
					<li class="border-surface-200-800 border-b">
						<Switch
							class="w-full justify-between gap-4 py-3"
							checked={isOn}
							disabled={isOn && directionsOn === 1}
							onCheckedChange={(event) => practice.setOption(item.id, event.checked)}
						>
							<Switch.Label class="min-w-0">
								<span class="block font-bold">{item.label}</span>
								<span class="text-surface-600-400 block truncate text-sm font-normal">
									{item.description}
								</span>
							</Switch.Label>
							<Switch.Control class="shrink-0">
								<Switch.Thumb />
							</Switch.Control>
							<Switch.HiddenInput />
						</Switch>
					</li>
				{/each}
			</ul>
		</section>
	{/snippet}
</PracticeView>
