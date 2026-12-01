<script lang="ts">
	/**
	 * A handful of answers to tap, for modules answered by choosing: large
	 * enough for a thumb, and on keys 1, 2, 3 … with a keyboard.
	 */
	export interface Choice {
		id: string;
		label: string;
		/** Colour classes; tonal if absent. */
		classes?: string;
	}

	interface Props {
		choices: Choice[];
		/** Choices already tried and wrong. */
		tried?: string[];
		/** No choice can be made, e.g. while the answer is confirmed. */
		locked?: boolean;
		/** Language of the labels, for screen readers and hyphenation. */
		lang?: string;
		/** side-by-side: short labels in one row. stacked: longer labels, two columns from tablet width. */
		layout?: 'side-by-side' | 'stacked';
		onchoose: (id: string) => void;
	}

	let { choices, tried = [], locked = false, lang, layout = 'side-by-side', onchoose }: Props = $props();

	function choose(id: string) {
		if (!locked && !tried.includes(id)) onchoose(id);
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		// Not while a text field is being typed in.
		if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return;
		const choice = choices[Number(event.key) - 1];
		if (!choice) return;
		event.preventDefault();
		choose(choice.id);
	}
</script>

<svelte:window {onkeydown} />

<div
	class={[
		'mx-auto grid gap-2 sm:gap-3',
		layout === 'side-by-side' ? 'max-w-md' : 'max-w-2xl sm:grid-cols-2'
	]}
	style:grid-template-columns={layout === 'side-by-side' ? `repeat(${choices.length}, minmax(0, 1fr))` : undefined}
>
	{#each choices as choice, index (choice.id)}
		<button
			type="button"
			{lang}
			class={[
				'btn h-auto gap-0 font-bold whitespace-normal disabled:opacity-30',
				layout === 'side-by-side' ? 'flex-col py-4 text-2xl' : 'justify-start gap-3 py-3 text-left text-lg',
				choice.classes ?? 'preset-tonal'
			]}
			disabled={locked || tried.includes(choice.id)}
			onclick={() => choose(choice.id)}
		>
			{#if layout === 'stacked'}
				<!-- The key hint is for keyboards; phones do not need it. -->
				<span class="hidden text-xs font-normal opacity-70 sm:block" aria-hidden="true">{index + 1}</span>
			{/if}
			<span class="min-w-0 break-words">{choice.label}</span>
			{#if layout === 'side-by-side'}
				<span class="hidden text-xs font-normal opacity-80 sm:block" aria-hidden="true">
					key {index + 1}
				</span>
			{/if}
		</button>
	{/each}
</div>
