<script lang="ts">
	import { AppBar, Switch } from '@skeletonlabs/skeleton-svelte';

	let count = $state(0);
	let extraCheese = $state(false);
</script>

<svelte:head>
	<title>Deutsch Pizza</title>
</svelte:head>

<AppBar>
	<AppBar.Toolbar class="grid-cols-[auto_1fr_auto]">
		<AppBar.Lead>
			<span class="text-2xl">🍕</span>
		</AppBar.Lead>
		<AppBar.Headline>
			<h1 class="h4">Deutsch Pizza</h1>
		</AppBar.Headline>
	</AppBar.Toolbar>
</AppBar>

<div class="grid h-3 grid-rows-3" aria-hidden="true">
	<div class="bg-tertiary-950"></div>
	<div class="bg-secondary-500"></div>
	<div class="bg-primary-500"></div>
</div>

<main class="mx-auto max-w-xl space-y-6 p-6">
	<div class="card space-y-4 border p-6">
		<h2 class="h3">It works!</h2>
		<p>SvelteKit, Svelte 5, Tailwind 4 and Skeleton are up and running.</p>

		<div class="flex items-center gap-4">
			<button type="button" class="btn preset-filled-primary-500" onclick={() => count++}>
				Clicked {count}
				{count === 1 ? 'time' : 'times'}
			</button>
			<button type="button" class="btn preset-filled-secondary-500" onclick={() => (count = 0)}>
				Reset
			</button>
			<button type="button" class="btn preset-filled-tertiary-500">Tertiary</button>
		</div>

		<Switch checked={extraCheese} onCheckedChange={(e) => (extraCheese = e.checked)}>
			<Switch.Control>
				<Switch.Thumb />
			</Switch.Control>
			<Switch.Label>Extra cheese: {extraCheese ? 'yes' : 'no'}</Switch.Label>
			<Switch.HiddenInput />
		</Switch>
	</div>
</main>
