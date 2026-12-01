<script lang="ts">
	/** The stats screen shared by all modules. */
	import { onMount, type Snippet } from 'svelte';
	import type { PracticeSet } from '#lib/practice/practice.svelte.ts';
	import {
		formatDate,
		formatDuration,
		formatPercent,
		formatSeconds,
		needsPractice,
		perSet,
		timePractised,
		totals
	} from '#lib/practice/stats.ts';
	import type { CardState, Milestone, PracticeSession } from '#lib/srs/types.ts';
	import { backfillTime } from '#lib/practice/recorder.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	interface Props {
		/** Module id progress is stored under. */
		module: string;
		/** The module's name, e.g. "Numbers". */
		title: string;
		practiseHref: string;
		/** What one item is called, capitalised: "Number", "Time". */
		noun: string;
		sets: PracticeSet[];
		/** How an item is shown, e.g. "17" or "16:45". */
		label: (itemId: string) => string;
		/** The item's German answer. */
		german: (itemId: string) => string;
		/** A module-specific overview, shown beside the tables. */
		overview?: Snippet<[CardState[]]>;
	}

	let { module, title, practiseHref, noun, sets, label, german, overview }: Props = $props();

	const store = getProgressStore();

	let states = $state<CardState[]>([]);
	let sessions = $state<PracticeSession[]>([]);
	let milestones = $state<Milestone[]>([]);
	let loaded = $state(false);

	const overall = $derived(totals(states));
	const weakest = $derived(needsPractice(states));
	const bySet = $derived(perSet(states, sets));
	const time = $derived(timePractised(sessions));
	/** When each set was first mastered. */
	const mastered = $derived(
		new Map(
			milestones
				.filter((milestone) => milestone.kind === 'set_mastered')
				.map((milestone) => [milestone.setId, milestone])
		)
	);
	const tiles = $derived([
		{
			label: time.estimated ? 'Time practised (partly estimated)' : 'Time practised',
			value: formatDuration(time.activeMs)
		},
		{ label: 'Answers', value: String(overall.answers) },
		{ label: 'Correct', value: formatPercent(overall.accuracy) },
		{ label: 'Avg. thinking time', value: formatSeconds(overall.avgThinkMs) },
		{ label: `${noun}s practised`, value: String(overall.itemsSeen) }
	]);

	async function load() {
		await backfillTime(store, module);
		[states, sessions, milestones] = await Promise.all([
			store.getCardStates(module),
			store.getSessions(module),
			store.getMilestones(module)
		]);
		loaded = true;
	}

	async function reset() {
		if (!confirm(`Delete all your ${title} progress? This cannot be undone.`)) return;
		await store.resetProgress(module);
		await load();
	}

	onMount(load);
</script>

<svelte:head>
	<title>{title} stats · Deutsch Pizza</title>
</svelte:head>

<header class="flex flex-wrap items-end justify-between gap-2">
	<h1 class="h2">{title} stats</h1>
	<a href={practiseHref} class="btn btn-sm preset-filled-primary-500">Practise</a>
</header>

{#snippet weakTable()}
	<section class="space-y-3" aria-labelledby="weak-heading">
		<h2 id="weak-heading" class="h4">Needs practice</h2>
		{#if weakest.length === 0}
			<p>Nothing stands out. Everything you practised is answered fast.</p>
		{:else}
			<div class="table-wrap">
				<table class="table">
					<thead>
						<tr>
							<th>{noun}</th>
							<th>German</th>
							<th class="text-right">Correct</th>
							<th class="text-right">Thinking time</th>
						</tr>
					</thead>
					<tbody>
						{#each weakest as state (state.itemId)}
							<tr>
								<td class="font-mono font-bold">{label(state.itemId)}</td>
								<td>{german(state.itemId)}</td>
								<td class="text-right">{state.correct} of {state.seen}</td>
								<td class="text-right">{formatSeconds(state.avgThinkMs)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
{/snippet}

{#snippet setTable()}
	<section class="space-y-3" aria-labelledby="sets-heading">
		<h2 id="sets-heading" class="h4">By set</h2>
		<div class="table-wrap">
			<table class="table">
				<thead>
					<tr>
						<th>Set</th>
						<th class="text-right">Practised</th>
						<th class="text-right">Correct</th>
						<th class="text-right">Thinking time</th>
						<th class="text-right">Time spent</th>
						<th>Mastered</th>
					</tr>
				</thead>
				<tbody>
					{#each bySet as set (set.id)}
						{@const first = mastered.get(set.id)}
						<tr>
							<td class="font-bold">{set.label}</td>
							<td class="text-right">{set.itemsSeen} of {set.size}</td>
							<td class="text-right">{formatPercent(set.accuracy)}</td>
							<td class="text-right">{formatSeconds(set.avgThinkMs)}</td>
							<td class="text-right">
								{set.mastery.activeMs > 0 ? formatDuration(set.mastery.activeMs) : '–'}
							</td>
							<td>
								{#if first}
									<span class="block">✓ {formatDate(first.reachedAt)}</span>
									<span class="text-surface-600-400 block text-sm">
										took {formatDuration(first.activeMs)}, {first.answers} answers
										{#if !set.mastery.done}· now {set.mastery.mastered} of {set.mastery.needed}{/if}
									</span>
								{:else if set.itemsSeen > 0}
									{set.mastery.mastered} of {set.mastery.needed}
								{:else}
									–
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="text-surface-600-400 text-sm">
			A set is mastered when 90% of it is answered fast. Large sets are judged on at least 60
			practised items.
		</p>
	</section>
{/snippet}

{#if !loaded}
	<p>Loading…</p>
{:else if overall.answers === 0}
	<p>No answers yet. Practise a little and your stats will appear here.</p>
{:else}
	<dl class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
		{#each tiles as tile (tile.label)}
			<div class="card border-surface-200-800 border p-4">
				<dt class="text-surface-600-400 text-sm">{tile.label}</dt>
				<dd class="font-mono text-2xl font-bold">{tile.value}</dd>
			</div>
		{/each}
	</dl>

	<!-- One column on small screens; two on large ones. -->
	<div class="grid gap-6 lg:grid-cols-2 lg:items-start">
		{#if overview}
			<div class="space-y-6">
				{@render weakTable()}
				{@render setTable()}
			</div>
			{@render overview(states)}
		{:else}
			{@render weakTable()}
			{@render setTable()}
		{/if}
	</div>

	<button type="button" class="btn preset-outlined-secondary-500" onclick={reset}>
		Reset {title} progress
	</button>
{/if}
