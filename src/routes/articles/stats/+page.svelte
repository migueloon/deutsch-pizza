<script lang="ts">
	import StatsView from '#lib/components/practice/StatsView.svelte';
	import { ARTICLE_COLORS } from '#lib/modules/articles/colors.ts';
	import { ARTICLES } from '#lib/modules/articles/rules.ts';
	import { ARTICLES_MODULE, ARTICLE_SETS, NOUNS } from '#lib/modules/articles/sets.ts';
	import { formatPercent, formatSeconds } from '#lib/practice/stats.ts';
	import type { CardState } from '#lib/srs/types.ts';

	/** Accuracy and speed per gender, to show which of the three is the weak one. */
	function byArticle(states: CardState[]) {
		return ARTICLES.map((article) => {
			const own = states.filter((state) => NOUNS.get(state.itemId)?.article === article && state.seen > 0);
			const seen = own.reduce((sum, state) => sum + state.seen, 0);
			const correct = own.reduce((sum, state) => sum + state.correct, 0);
			const timed = own.flatMap((state) => (state.avgThinkMs === null ? [] : [state.avgThinkMs]));
			const avgThinkMs = timed.length ? timed.reduce((sum, ms) => sum + ms, 0) / timed.length : null;
			return { article, nouns: own.length, seen, correct, avgThinkMs };
		});
	}
</script>

<StatsView
	module={ARTICLES_MODULE}
	title="Der Die Das"
	practiseHref="/articles"
	noun="Noun"
	sets={ARTICLE_SETS}
	label={(itemId) => NOUNS.get(itemId)?.word ?? itemId}
	german={(itemId) => itemId}
>
	{#snippet overview(states)}
		<section class="space-y-3" aria-labelledby="gender-heading">
			<h2 id="gender-heading" class="h4">By article</h2>
			<dl class="grid grid-cols-3 gap-3">
				{#each byArticle(states) as row (row.article)}
					<div class="card border-surface-200-800 space-y-1 border p-4">
						<dt class={['text-2xl font-bold', ARTICLE_COLORS[row.article].text]} lang="de">
							{row.article}
						</dt>
						<dd>
							{#if row.seen === 0}
								<span class="text-surface-600-400">Not practised</span>
							{:else}
								<span class="block text-xl font-bold">{formatPercent(row.correct / row.seen)}</span>
								<span class="text-surface-600-400 block text-sm">
									{row.nouns} nouns · {formatSeconds(row.avgThinkMs)}
								</span>
							{/if}
						</dd>
					</div>
				{/each}
			</dl>
		</section>
	{/snippet}
</StatsView>
