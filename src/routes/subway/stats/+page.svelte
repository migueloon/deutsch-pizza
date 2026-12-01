<script lang="ts">
	import { onMount } from 'svelte';
	import { FIELD_LABELS, type Field } from '#lib/modules/subway/order.ts';
	import { SUBWAY_MODULE } from '#lib/modules/subway/simulator.svelte.ts';
	import { formatDuration, formatPercent, timePractised } from '#lib/practice/stats.ts';
	import type { Attempt, PracticeSession } from '#lib/srs/types.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const store = getProgressStore();

	let attempts = $state<Attempt[]>([]);
	let sessions = $state<PracticeSession[]>([]);
	let loaded = $state(false);

	const rounds = $derived(attempts.filter((attempt) => attempt.itemId === 'round'));
	const steps = $derived(attempts.filter((attempt) => attempt.itemId !== 'round'));
	const tiles = $derived([
		{ label: 'Time practised', value: formatDuration(timePractised(sessions).activeMs) },
		{ label: 'Orders', value: String(rounds.length) },
		{ label: 'Perfect orders', value: String(rounds.filter((round) => round.correct).length) },
		{
			label: 'Steps right',
			value: formatPercent(steps.length ? steps.filter((step) => step.correct).length / steps.length : null)
		}
	]);
	/** Accuracy per step of the order, weakest first. */
	const bySteps = $derived(
		(Object.keys(FIELD_LABELS) as Field[])
			.map((field) => {
				const asked = steps.filter((step) => step.itemId === field);
				const right = asked.filter((step) => step.correct).length;
				return { field, label: FIELD_LABELS[field], asked: asked.length, right };
			})
			.filter((row) => row.asked > 0)
			.sort((a, b) => a.right / a.asked - b.right / b.asked)
	);

	async function load() {
		[attempts, sessions] = await Promise.all([
			store.getAttempts(SUBWAY_MODULE),
			store.getSessions(SUBWAY_MODULE)
		]);
		loaded = true;
	}

	async function reset() {
		if (!confirm('Delete all your Subway progress? This cannot be undone.')) return;
		await store.resetProgress(SUBWAY_MODULE);
		await load();
	}

	onMount(load);
</script>

<svelte:head>
	<title>Subway stats · Deutsch Pizza</title>
</svelte:head>

<header class="flex flex-wrap items-end justify-between gap-2">
	<h1 class="h2">Subway stats</h1>
	<a href="/subway" class="btn btn-sm preset-filled-primary-500">Order</a>
</header>

{#if !loaded}
	<p>Loading…</p>
{:else if rounds.length === 0}
	<p>No orders yet. Finish an order with a ticket and your stats will appear here.</p>
{:else}
	<dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
		{#each tiles as tile (tile.label)}
			<div class="card border-surface-200-800 border p-4">
				<dt class="text-surface-600-400 text-sm">{tile.label}</dt>
				<dd class="font-mono text-2xl font-bold">{tile.value}</dd>
			</div>
		{/each}
	</dl>

	<section class="max-w-2xl space-y-3" aria-labelledby="steps-heading">
		<h2 id="steps-heading" class="h4">By step, weakest first</h2>
		<div class="table-wrap">
			<table class="table">
				<thead>
					<tr>
						<th>Step</th>
						<th class="text-right">Right</th>
						<th class="text-right">Share</th>
					</tr>
				</thead>
				<tbody>
					{#each bySteps as row (row.field)}
						<tr>
							<td class="font-bold">{row.label}</td>
							<td class="text-right">{row.right} of {row.asked}</td>
							<td class="text-right">{formatPercent(row.right / row.asked)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<button type="button" class="btn preset-outlined-secondary-500" onclick={reset}>
		Reset Subway progress
	</button>
{/if}
