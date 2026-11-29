<script lang="ts">
	import { onMount } from 'svelte';
	import { toGerman } from '#lib/german/numbers.ts';
	import { NUMBERS_MODULE } from '#lib/modules/numbers/sets.ts';
	import {
		formatPercent,
		formatSeconds,
		needsPractice,
		perSet,
		totals
	} from '#lib/modules/numbers/stats.ts';
	import { SRS } from '#lib/srs/config.ts';
	import type { CardState } from '#lib/srs/types.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const store = getProgressStore();

	let states = $state<CardState[]>([]);
	let loaded = $state(false);

	const overall = $derived(totals(states));
	const weakest = $derived(needsPractice(states));
	const sets = $derived(perSet(states));
	const byNumber = $derived(new Map(states.map((state) => [Number(state.itemId), state])));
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

	function describe(n: number): string {
		const state = byNumber.get(n);
		const base = `${n} — ${toGerman(n)}: ${levels[level(state)].label}`;
		if (!state || state.seen === 0) return base;
		return `${base}, ${state.correct} of ${state.seen} correct, ${formatSeconds(state.avgThinkMs)} thinking time`;
	}

	async function load() {
		states = await store.getCardStates(NUMBERS_MODULE);
		loaded = true;
	}

	async function reset() {
		if (!confirm('Delete all your Numbers progress? This cannot be undone.')) return;
		await store.resetProgress(NUMBERS_MODULE);
		await load();
	}

	onMount(load);
</script>

<svelte:head>
	<title>Numbers stats · Deutsch Pizza</title>
</svelte:head>

<header class="flex flex-wrap items-end justify-between gap-2">
	<h1 class="h2">Numbers stats</h1>
	<a href="/numbers" class="btn btn-sm preset-filled-primary-500">Practise</a>
</header>

{#if !loaded}
	<p>Loading…</p>
{:else if overall.answers === 0}
	<p>No answers yet. Practise a few numbers and your stats will appear here.</p>
{:else}
	<dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
		{#each [{ label: 'Answers', value: String(overall.answers) }, { label: 'Correct', value: formatPercent(overall.accuracy) }, { label: 'Avg. thinking time', value: formatSeconds(overall.avgThinkMs) }, { label: 'Numbers practised', value: String(overall.numbersSeen) }] as tile (tile.label)}
			<div class="card border-surface-200-800 border p-4">
				<dt class="text-surface-600-400 text-sm">{tile.label}</dt>
				<dd class="font-mono text-2xl font-bold">{tile.value}</dd>
			</div>
		{/each}
	</dl>

	<!-- One column on small screens; tables beside the grid on large ones. -->
	<div class="grid gap-6 lg:grid-cols-2 lg:items-start">
		<div class="space-y-6">
			<section class="space-y-3" aria-labelledby="weak-heading">
				<h2 id="weak-heading" class="h4">Needs practice</h2>
				{#if weakest.length === 0}
					<p>Nothing stands out. Every number you practised is answered fast.</p>
				{:else}
					<div class="table-wrap">
						<table class="table">
							<thead>
								<tr>
									<th>Number</th>
									<th>German</th>
									<th class="text-right">Correct</th>
									<th class="text-right">Thinking time</th>
								</tr>
							</thead>
							<tbody>
								{#each weakest as state (state.itemId)}
									<tr>
										<td class="font-mono font-bold">{state.itemId}</td>
										<td>{toGerman(Number(state.itemId))}</td>
										<td class="text-right">{state.correct} of {state.seen}</td>
										<td class="text-right">{formatSeconds(state.avgThinkMs)}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</section>

			<section class="space-y-3" aria-labelledby="sets-heading">
				<h2 id="sets-heading" class="h4">By number set</h2>
				<div class="table-wrap">
					<table class="table">
						<thead>
							<tr>
								<th>Set</th>
								<th class="text-right">Practised</th>
								<th class="text-right">Correct</th>
								<th class="text-right">Thinking time</th>
							</tr>
						</thead>
						<tbody>
							{#each sets as set (set.id)}
								<tr>
									<td class="font-bold">{set.label}</td>
									<td class="text-right">{set.numbersSeen} of {set.size}</td>
									<td class="text-right">{formatPercent(set.accuracy)}</td>
									<td class="text-right">{formatSeconds(set.avgThinkMs)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</section>
		</div>

		<section class="space-y-3" aria-labelledby="grid-heading">
			<h2 id="grid-heading" class="h4">0–99 at a glance</h2>
			<ul class="grid grid-cols-10 gap-1">
				{#each grid as n (n)}
					<li
						class={[
							'rounded-base flex aspect-square items-center justify-center font-mono text-xs sm:text-sm',
							levels[level(byNumber.get(n))].classes
						]}
						title={describe(n)}
					>
						<span aria-hidden="true">{n}</span>
						<span class="sr-only">{describe(n)}</span>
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
	</div>

	<button type="button" class="btn preset-outlined-secondary-500" onclick={reset}>
		Reset Numbers progress
	</button>
{/if}
