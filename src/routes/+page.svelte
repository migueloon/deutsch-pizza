<script lang="ts">
	import { INPUT_MODES, MODULES } from '#lib/modules/registry.ts';
</script>

<svelte:head>
	<title>Deutsch Pizza</title>
</svelte:head>

<ul class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
	{#each MODULES as module (module.id)}
		<li>
			<a
				href={module.href}
				class="card preset-filled-surface-100-900 divide-surface-200-800 hover:ring-primary-500 flex h-full flex-col divide-y overflow-hidden transition hover:ring-2"
			>
				<header>
					<!-- Decorative: the heading below names the module. -->
					<img src={module.image} class="aspect-21/9 w-full object-cover" alt="" />
				</header>

				<!-- Takes the spare height, so every card's footer sits at the bottom. -->
				<article class="flex-1 space-y-4 p-4">
					<div>
						<p class="h6">{module.german}</p>
						<h2 class="h3">{module.title}</h2>
					</div>
					<p class="opacity-60">{module.description}</p>
				</article>

				<footer class="flex items-center justify-between gap-4 p-4">
					<span class={['badge', INPUT_MODES[module.input].classes]}>
						{INPUT_MODES[module.input].label}
					</span>
				</footer>
			</a>
		</li>
	{/each}
</ul>
