<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { AppBar } from '@skeletonlabs/skeleton-svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<AppBar>
	<AppBar.Toolbar class="grid-cols-[auto_1fr_auto]">
		<AppBar.Lead>
			<a href="/" class="text-2xl" aria-label="Deutsch Pizza home">🍕</a>
		</AppBar.Lead>
		<AppBar.Headline>
			<a href="/" class="h4">Deutsch Pizza</a>
		</AppBar.Headline>
		<AppBar.Trail>
			<a href="/stats" class="btn btn-sm preset-tonal">Stats</a>
		</AppBar.Trail>
	</AppBar.Toolbar>
</AppBar>

<div class="grid h-3 grid-rows-3" aria-hidden="true">
	<div class="bg-tertiary-950"></div>
	<div class="bg-secondary-500"></div>
	<div class="bg-primary-500"></div>
</div>

<main class="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
	{@render children()}
</main>
