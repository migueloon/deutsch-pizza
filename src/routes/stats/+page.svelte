<script lang="ts">
	/** Everything across modules: time, what is mastered, and what needs work. */
	import { onMount } from 'svelte';
	import { conceptKnowledge, weakestConcepts } from '#lib/knowledge/knowledge.ts';
	import { MODULE_CONCEPTS, MODULE_FACTS, describeConcept } from '#lib/modules/subjects.ts';
	import {
		formatDate,
		formatDuration,
		formatPercent,
		perSet,
		timePractised
	} from '#lib/practice/stats.ts';
	import type { CardState, Milestone, PracticeSession } from '#lib/srs/types.ts';
	import { backfillTime } from '#lib/practice/recorder.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const store = getProgressStore();

	let states = $state<CardState[]>([]);
	let sessions = $state<PracticeSession[]>([]);
	let milestones = $state<Milestone[]>([]);
	let loaded = $state(false);

	const titles = new Map(MODULE_FACTS.map((module) => [module.id, module.title]));

	const modules = $derived(
		MODULE_FACTS.map((module) => {
			const own = sessions.filter((session) => session.module === module.id);
			const time = timePractised(own);
			const sets = perSet(
				states.filter((state) => state.module === module.id),
				module.sets
			);
			return {
				...module,
				time,
				sittings: own.filter((session) => !session.estimated).length,
				answers: own.reduce((sum, session) => sum + session.answers, 0),
				correct: own.reduce((sum, session) => sum + session.correct, 0),
				setsMastered: sets.filter((set) => set.mastery.done).length,
				lastAt: own.map((session) => session.endedAt).sort().at(-1) ?? null
			};
		})
	);
	const total = $derived(timePractised(sessions));
	const reached = $derived(
		milestones
			.map((milestone) => {
				const module = MODULE_FACTS.find((item) => item.id === milestone.module);
				const set = module?.sets.find((item) => item.id === milestone.setId);
				return {
					...milestone,
					moduleTitle: module?.title ?? milestone.module,
					what: milestone.kind === 'first_perfect_round' ? 'First perfect order' : (set?.label ?? milestone.setId)
				};
			})
			.sort((a, b) => b.reachedAt.localeCompare(a.reachedAt))
	);
	const weak = $derived(weakestConcepts(conceptKnowledge(states, MODULE_CONCEPTS)));

	onMount(async () => {
		// Modules practised before time was recorded, and not opened since, get their estimate here.
		for (const module of MODULE_FACTS) {
			if (module.sets.length > 0) await backfillTime(store, module.id);
		}
		[states, sessions, milestones] = await Promise.all([
			store.getAllCardStates(),
			store.getSessions(),
			store.getMilestones()
		]);
		loaded = true;
	});
</script>

<svelte:head>
	<title>Stats · Deutsch Pizza</title>
</svelte:head>

<header class="flex flex-wrap items-end justify-between gap-2">
	<h1 class="h2">Stats</h1>
	<a href="/review" class="btn btn-sm preset-tonal">Review content</a>
</header>

{#if !loaded}
	<p>Loading…</p>
{:else if sessions.length === 0}
	<p>Nothing practised yet. Your time and progress in every module will appear here.</p>
{:else}
	<section class="space-y-3" aria-labelledby="modules-heading">
		<h2 id="modules-heading" class="h4">
			By module
			<span class="text-surface-600-400 text-base font-normal">
				· {formatDuration(total.activeMs)} in total
			</span>
		</h2>
		<div class="table-wrap">
			<table class="table">
				<thead>
					<tr>
						<th>Module</th>
						<th class="text-right">Time practised</th>
						<th class="text-right">Sittings</th>
						<th class="text-right">Answers</th>
						<th class="text-right">Correct</th>
						<th class="text-right">Sets mastered</th>
						<th class="text-right">Last practised</th>
					</tr>
				</thead>
				<tbody>
					{#each modules as module (module.id)}
						<tr>
							<td class="font-bold"><a class="anchor" href={module.statsHref}>{module.title}</a></td>
							<td class="text-right">
								{module.time.activeMs > 0 ? formatDuration(module.time.activeMs) : '–'}{module.time.estimated ? '*' : ''}
							</td>
							<td class="text-right">{module.sittings || '–'}</td>
							<td class="text-right">{module.answers || '–'}</td>
							<td class="text-right">
								{formatPercent(module.answers ? module.correct / module.answers : null)}
							</td>
							<td class="text-right">
								{module.sets.length > 0 ? `${module.setsMastered} of ${module.sets.length}` : '–'}
							</td>
							<td class="text-right">{module.lastAt ? formatDate(module.lastAt) : '–'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="text-surface-600-400 text-sm">
			Time counts only while you practise: pauses are left out, and a stretch without an answer
			counts for at most 30 seconds. For Subway, an answer is a finished order.
			{#if total.estimated}
				* Includes an estimate for practice done before time was recorded; it runs low.
			{/if}
		</p>
	</section>

	<div class="grid gap-6 lg:grid-cols-2 lg:items-start">
		<section class="space-y-3" aria-labelledby="mastered-heading">
			<h2 id="mastered-heading" class="h4">Mastered</h2>
			{#if reached.length === 0}
				<p>
					Nothing yet. A set is mastered when 90% of it is answered fast; the time it took is
					recorded here.
				</p>
			{:else}
				<div class="table-wrap">
					<table class="table">
						<thead>
							<tr>
								<th>What</th>
								<th>When</th>
								<th class="text-right">Time it took</th>
								<th class="text-right">Answers</th>
							</tr>
						</thead>
						<tbody>
							{#each reached as item (item.id)}
								<tr>
									<td>
										<span class="block font-bold">{item.what}</span>
										<span class="text-surface-600-400 block text-sm">{item.moduleTitle}</span>
									</td>
									<td>{formatDate(item.reachedAt)}</td>
									<td class="text-right">{formatDuration(item.activeMs)}</td>
									<td class="text-right">{item.answers}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</section>

		<section class="space-y-3" aria-labelledby="weak-heading">
			<h2 id="weak-heading" class="h4">Weak spots across modules</h2>
			{#if weak.length === 0}
				<p>Nothing stands out.</p>
			{:else}
				<div class="table-wrap">
					<table class="table">
						<thead>
							<tr>
								<th>What</th>
								<th>Where</th>
								<th class="text-right">Correct</th>
							</tr>
						</thead>
						<tbody>
							{#each weak as item (item.concept)}
								<tr>
									<td class="font-bold" lang="de">{describeConcept(item.concept)}</td>
									<td>{item.modules.map((id) => titles.get(id) ?? id).join(', ')}</td>
									<td class="text-right">{item.correct} of {item.seen}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</section>
	</div>
{/if}
