<script lang="ts">
	import { Collapsible, Switch } from '@skeletonlabs/skeleton-svelte';
	import type { PracticeSet } from '#lib/practice/practice.svelte.ts';

	interface Props {
		heading: string;
		sets: PracticeSet[];
		enabled: string[];
		ontoggle: (id: string, enabled: boolean) => void;
		/** Name of the collapsible group that holds the sets of kind "drill". */
		drillsHeading?: string;
	}

	let { heading, sets, enabled, ontoggle, drillsHeading = 'Focused drills' }: Props = $props();

	const ranges = $derived(sets.filter((set) => set.kind === 'range'));
	const drills = $derived(sets.filter((set) => set.kind === 'drill'));
	const drillsOn = $derived(drills.filter((set) => enabled.includes(set.id)).length);
	// Open when a drill is in use, until the user opens or closes the group themselves.
	let chosenOpen = $state<boolean | null>(null);
	const drillsOpen = $derived(chosenOpen ?? drillsOn > 0);
</script>

{#snippet row(set: PracticeSet)}
	{@const isOn = enabled.includes(set.id)}
	<li class="border-surface-200-800 border-b">
		<Switch
			class="w-full justify-between gap-4 py-3"
			checked={isOn}
			disabled={isOn && enabled.length === 1}
			onCheckedChange={(event) => ontoggle(set.id, event.checked)}
		>
			<!-- Descriptions stay on one line so every row has the same height. -->
			<Switch.Label class="min-w-0">
				<span class="block font-bold">{set.label}</span>
				<span
					class="text-surface-600-400 block truncate text-sm font-normal"
					title={set.description}
				>
					{set.description}
				</span>
			</Switch.Label>
			<Switch.Control class="shrink-0">
				<Switch.Thumb />
			</Switch.Control>
			<Switch.HiddenInput />
		</Switch>
	</li>
{/snippet}

<section class="space-y-3" aria-labelledby="sets-heading">
	<h2 id="sets-heading" class="h5">{heading}</h2>
	<ul class="grid grid-cols-[minmax(0,1fr)] gap-x-6 sm:grid-cols-2 lg:grid-cols-1">
		{#each ranges as set (set.id)}
			{@render row(set)}
		{/each}
	</ul>

	{#if drills.length > 0}
		<Collapsible
			class="items-stretch"
			open={drillsOpen}
			onOpenChange={(event) => (chosenOpen = event.open)}
		>
			<Collapsible.Trigger class="btn preset-tonal w-full justify-between">
				<span>{drillsHeading}</span>
				<span class="flex items-center gap-2">
					{#if drillsOn > 0}
						<span class="badge preset-filled-primary-500">{drillsOn} on</span>
					{/if}
					<span aria-hidden="true">{drillsOpen ? '−' : '+'}</span>
				</span>
			</Collapsible.Trigger>
			<Collapsible.Content>
				<ul class="grid grid-cols-[minmax(0,1fr)] gap-x-6 sm:grid-cols-2 lg:grid-cols-1">
					{#each drills as set (set.id)}
						{@render row(set)}
					{/each}
				</ul>
			</Collapsible.Content>
		</Collapsible>
	{/if}
</section>
