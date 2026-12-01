<script lang="ts">
	import PracticeView from '#lib/components/practice/PracticeView.svelte';
	import { ARTICLE_COLORS } from '#lib/modules/articles/colors.ts';
	import { ARTICLES, type Article } from '#lib/modules/articles/rules.ts';
	import { ArticlesPractice } from '#lib/modules/articles/session.svelte.ts';
	import { NOUNS } from '#lib/modules/articles/sets.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const practice = new ArticlesPractice(getProgressStore());

	/** Articles already tried and wrong for this noun. */
	let tried = $state<Article[]>([]);

	$effect(() => {
		void practice.item;
		tried = [];
	});

	function choose(article: Article) {
		const noun = practice.noun;
		if (!noun || practice.paused || practice.phase === 'correct' || tried.includes(article)) return;
		if (article !== noun.article) tried.push(article);
		practice.choose(article);
	}

	/** Keys 1, 2 and 3 press the three buttons. */
	function onkeydown(event: KeyboardEvent) {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		const article = ARTICLES[Number(event.key) - 1];
		if (!article) return;
		event.preventDefault();
		choose(article);
	}
</script>

<svelte:window {onkeydown} />

<PracticeView
	{practice}
	title="Der Die Das"
	german="Artikel"
	statsHref="/articles/stats"
	noun="noun"
	setsHeading="Topics"
	questionHint="Der, die or das?"
	revealedHint="Tap it to continue"
	micHint="Listening… say the article with the noun, like “der Tisch”"
	spoken={practice.noun?.id}
>
	{#snippet prompt()}
		{#if practice.noun}
			<div class="space-y-2">
				<p class="text-4xl font-bold break-words sm:text-6xl" lang="de">{practice.noun.word}</p>
				<p class="text-surface-600-400">{practice.noun.english}</p>
			</div>
		{/if}
	{/snippet}

	{#snippet answer()}
		{#if practice.noun}
			<p class="h3" lang="de">
				<span class={ARTICLE_COLORS[practice.noun.article].text}>{practice.noun.article}</span>
				{practice.noun.word}
			</p>
			{#if practice.noun.rule}
				<p>{practice.noun.rule}</p>
			{/if}
		{/if}
	{/snippet}

	{#snippet recap(itemId)}
		{@const noun = NOUNS.get(itemId)}
		{#if noun}
			<span lang="de">
				<strong class={ARTICLE_COLORS[noun.article].text}>{noun.article}</strong>
				<strong>{noun.word}</strong>
			</span>
			{#if noun.rule}
				<span class="text-surface-600-400 text-sm">{noun.rule}</span>
			{/if}
		{/if}
	{/snippet}

	{#snippet input()}
		<div class="mx-auto grid max-w-md grid-cols-3 gap-2 sm:gap-3">
			{#each ARTICLES as article, index (article)}
				<button
					type="button"
					lang="de"
					class={[
						'btn flex-col gap-0 py-4 text-2xl font-bold disabled:opacity-30',
						ARTICLE_COLORS[article].solid
					]}
					disabled={practice.phase === 'correct' || tried.includes(article)}
					onclick={() => choose(article)}
				>
					{article}
					<!-- The key hint is for keyboards; phones do not need it. -->
					<span class="hidden text-xs font-normal opacity-80 sm:block" aria-hidden="true">
						key {index + 1}
					</span>
				</button>
			{/each}
		</div>
	{/snippet}
</PracticeView>
