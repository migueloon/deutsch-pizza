<script lang="ts">
	import { Switch } from '@skeletonlabs/skeleton-svelte';
	import PracticeView from '#lib/components/practice/PracticeView.svelte';
	import AnalogClock from '#lib/components/time/AnalogClock.svelte';
	import DayPartsReference from '#lib/components/time/DayPartsReference.svelte';
	import DigitalClock from '#lib/components/time/DigitalClock.svelte';
	import { TimePractice, type ClockFace } from '#lib/modules/time/session.svelte.ts';
	import { timeFromId, toGermanTime } from '#lib/german/time.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const practice = new TimePractice(getProgressStore());

	const faces: { id: ClockFace; label: string; description: string }[] = [
		{ id: 'analog', label: 'Analog', description: 'Hands, on the sky of that hour' },
		{ id: 'digital', label: 'Digital', description: '24-hour display' }
	];
	const facesOn = $derived(faces.filter((face) => practice.options[face.id]).length);
</script>

<PracticeView
	{practice}
	title="Time"
	german="Uhrzeit"
	statsHref="/time/stats"
	noun="time"
	setsHeading="Time sets"
>
	{#snippet prompt()}
		<p class="h5">Wie spät ist es?</p>
		{#if practice.time}
			{#if practice.face === 'analog'}
				<AnalogClock time={practice.time} />
			{:else}
				<DigitalClock time={practice.time} />
			{/if}
		{/if}
	{/snippet}

	{#snippet recap(itemId)}
		{@const said = toGermanTime(timeFromId(itemId))}
		<span lang="de"><strong>{said.everyday}</strong> {said.dayPart}</span>
		{#if said.official !== said.everyday}
			<span class="text-surface-600-400 text-sm" lang="de">{said.official}</span>
		{/if}
	{/snippet}

	{#snippet answer()}
		{#if practice.german}
			<p class="h3">{practice.german.everyday} <span class="font-normal">{practice.german.dayPart}</span></p>
			{#if practice.german.official !== practice.german.everyday}
				<p>{practice.german.official}</p>
			{/if}
		{/if}
	{/snippet}

	{#snippet settings()}
		<section class="space-y-3" aria-labelledby="faces-heading">
			<h2 id="faces-heading" class="h5">Clocks</h2>
			<ul class="grid grid-cols-[minmax(0,1fr)] gap-x-6 sm:grid-cols-2 lg:grid-cols-1">
				{#each faces as face (face.id)}
					{@const isOn = practice.options[face.id]}
					<li class="border-surface-200-800 border-b">
						<Switch
							class="w-full justify-between gap-4 py-3"
							checked={isOn}
							disabled={isOn && facesOn === 1}
							onCheckedChange={(event) => practice.setOption(face.id, event.checked)}
						>
							<Switch.Label class="min-w-0">
								<span class="block font-bold">{face.label}</span>
								<span class="text-surface-600-400 block truncate text-sm font-normal">
									{face.description}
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

	{#snippet reference()}
		<DayPartsReference />
	{/snippet}
</PracticeView>
