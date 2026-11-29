<script lang="ts">
	import StatsView from '#lib/components/practice/StatsView.svelte';
	import { toGerman } from '#lib/german/numbers.ts';
	import { NUMBERS_MODULE, NUMBER_SETS } from '#lib/modules/numbers/sets.ts';
	import { formatSeconds } from '#lib/practice/stats.ts';
	import { SRS } from '#lib/srs/config.ts';
	import type { CardState } from '#lib/srs/types.ts';

	const grid = Array.from({ length: 100 }, (_, n) => n);

	type Level = 'new' | 'weak' | 'learning' | 'strong';

	const levels: Record<Level, { label: string; classes: string }> = {
		new: { label: 'Not practised', classes: 'border-surface-200-800 text-surface-600-400 border' },
		weak: { label: 'Needs practice', classes: 'bg-secondary-500 text-secondary-contrast-500' },
		learning: { label: 'Getting there', classes: 'bg-primary-500 text-primary-contrast-500' },
		strong: { label: 'Fast', classes: 'bg-success-500 text-success-contrast-500' }
	};

	function level(state: CardState | undefined): Level {
		if (!state || state.seen === 0) return 'new';
		if (state.strength >= SRS.maxStrength * 0.6) return 'strong';
		if (state.strength >= SRS.maxStrength * 0.3) return 'learning';
		return 'weak';
	}

	function describe(n: number, state: CardState | undefined): string {
		const base = `${n} — ${toGerman(n)}: ${levels[level(state)].label}`;
		if (!state || state.seen === 0) return base;
		return `${base}, ${state.correct} of ${state.seen} correct, ${formatSeconds(state.avgThinkMs)} thinking time`;
	}
</script>

<StatsView
	module={NUMBERS_MODULE}
	title="Numbers"
	practiseHref="/numbers"
	noun="Number"
	sets={NUMBER_SETS}
	label={(itemId) => itemId}
	german={(itemId) => toGerman(Number(itemId))}
>
	{#snippet overview(states)}
		{@const byNumber = new Map(states.map((state) => [Number(state.itemId), state]))}
		<section class="space-y-3" aria-labelledby="grid-heading">
			<h2 id="grid-heading" class="h4">0–99 at a glance</h2>
			<ul class="grid grid-cols-10 gap-1">
				{#each grid as n (n)}
					{@const state = byNumber.get(n)}
					<li
						class={[
							'rounded-base flex aspect-square items-center justify-center font-mono text-xs sm:text-sm',
							levels[level(state)].classes
						]}
						title={describe(n, state)}
					>
						<span aria-hidden="true">{n}</span>
						<span class="sr-only">{describe(n, state)}</span>
					</li>
				{/each}
			</ul>
			<ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
				{#each Object.values(levels) as item (item.label)}
					<li class="flex items-center gap-2">
						<span class={['rounded-base size-4', item.classes]}></span>
						{item.label}
					</li>
				{/each}
			</ul>
		</section>
	{/snippet}
</StatsView>
