<script lang="ts">
	import StatsView from '#lib/components/practice/StatsView.svelte';
	import { VOCABULARY_MODULE, VOCABULARY_SETS, parseItem } from '#lib/modules/vocabulary/sets.ts';
	import { formatPercent, formatSeconds, totals } from '#lib/practice/stats.ts';
	import type { CardState } from '#lib/srs/types.ts';

	const directions = [
		{ id: 'r', label: 'Understand', description: 'German → meaning' },
		{ id: 'p', label: 'Say it', description: 'meaning → German' }
	];

	const of = (states: CardState[], direction: string) =>
		totals(states.filter((state) => state.itemId.startsWith(`${direction}:`)));
</script>

<StatsView
	module={VOCABULARY_MODULE}
	title="Vocabulary"
	practiseHref="/vocabulary"
	noun="Word"
	sets={VOCABULARY_SETS}
	label={(itemId) => {
		const item = parseItem(itemId);
		return item ? `${item.word.german} ${item.direction === 'r' ? '→' : '←'}` : itemId;
	}}
	german={(itemId) => parseItem(itemId)?.word.english ?? ''}
>
	{#snippet overview(states)}
		<section class="space-y-3" aria-labelledby="direction-heading">
			<h2 id="direction-heading" class="h4">By direction</h2>
			<dl class="grid grid-cols-2 gap-3">
				{#each directions as direction (direction.id)}
					{@const figures = of(states, direction.id)}
					<div class="card border-surface-200-800 space-y-1 border p-4">
						<dt>
							<span class="block font-bold">{direction.label}</span>
							<span class="text-surface-600-400 block text-sm">{direction.description}</span>
						</dt>
						<dd>
							{#if figures.answers === 0}
								<span class="text-surface-600-400">Not practised</span>
							{:else}
								<span class="block text-xl font-bold">{formatPercent(figures.accuracy)}</span>
								<span class="text-surface-600-400 block text-sm">
									{figures.itemsSeen} words · {formatSeconds(figures.avgThinkMs)}
								</span>
							{/if}
						</dd>
					</div>
				{/each}
			</dl>
			<p class="text-surface-600-400 text-sm">
				In the tables, → marks a word asked for its meaning and ← one asked for its German.
			</p>
		</section>
	{/snippet}
</StatsView>
