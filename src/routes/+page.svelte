<script lang="ts">
	import { MODULES } from '#lib/modules/registry.ts';
</script>

<svelte:head>
	<title>Deutsch Pizza</title>
</svelte:head>

<header class="space-y-2">
	<h1 class="h2">Guten Appetit!</h1>
	<p>A toolkit for learning German, one slice at a time. Pick a module to practise.</p>
</header>

<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
	{#each MODULES as module (module.id)}
		<li>
			<a
				href={module.href}
				class="card preset-filled-surface-100-900 border-surface-200-800 hover:border-primary-500 block h-full space-y-3 border p-6 transition-colors"
			>
				<span class="badge preset-filled-primary-500 font-mono text-lg">{module.symbol}</span>
				<h2 class="h3">
					{module.title}
					<span class="text-surface-600-400 text-base font-normal">· {module.german}</span>
				</h2>
				<p>{module.description}</p>
			</a>
		</li>
	{/each}
</ul>
