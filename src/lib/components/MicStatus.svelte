<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Switch } from '@skeletonlabs/skeleton-svelte';
	import type { SpeechListener } from '#lib/speech/recognizer.svelte.ts';

	interface Props {
		listener: SpeechListener;
		onenabledchange: (enabled: boolean) => void;
		/** What to say, shown while listening and before anything was heard. */
		hint?: string;
		/** Further controls, shown beside the microphone switch. */
		controls?: Snippet;
	}

	let { listener, onenabledchange, hint = 'Listening…', controls }: Props = $props();

	const hasSwitch = $derived(listener.status === 'listening' || listener.status === 'off');
</script>

{#if listener.status === 'unsupported'}
	<div class="card preset-tonal-warning space-y-1 p-4" role="status">
		<p class="font-bold">Voice answers are not available in this browser</p>
		<p>
			Speech recognition works in Chrome, Edge and Safari. You can still practise by typing the
			answers below.
		</p>
	</div>
{:else if listener.status === 'prompt'}
	<div class="card preset-tonal-primary flex flex-wrap items-center justify-between gap-4 p-4">
		<div class="space-y-1">
			<p class="font-bold">Microphone access is needed for voice answers</p>
			<p>Your browser will ask for permission. You can also just type the answers.</p>
		</div>
		<button
			type="button"
			class="btn preset-filled-primary-500"
			onclick={() => listener.requestPermission()}
		>
			Enable microphone
		</button>
	</div>
{:else if listener.status === 'denied'}
	<div class="card preset-tonal-error flex flex-wrap items-center justify-between gap-4 p-4" role="alert">
		<div class="space-y-1">
			<p class="font-bold">The microphone is blocked for this site</p>
			<p>
				Allow it in your browser: click the icon at the left of the address bar, set Microphone to
				“Allow”, then try again. Typing still works.
			</p>
		</div>
		<button
			type="button"
			class="btn preset-filled-secondary-500"
			onclick={() => listener.requestPermission()}
		>
			Try again
		</button>
	</div>
{:else if listener.status === 'error'}
	<div class="card preset-tonal-error flex flex-wrap items-center justify-between gap-4 p-4" role="alert">
		<div class="space-y-1">
			<p class="font-bold">Voice answers stopped working</p>
			<p>{listener.error} Typing still works.</p>
		</div>
		<button type="button" class="btn preset-filled-secondary-500" onclick={() => listener.start()}>
			Try again
		</button>
	</div>
{/if}

<div class="flex flex-wrap items-center gap-x-6 gap-y-2">
	{#if hasSwitch}
		<Switch
			checked={listener.status === 'listening'}
			onCheckedChange={(event) => onenabledchange(event.checked)}
		>
			<Switch.Control>
				<Switch.Thumb />
			</Switch.Control>
			<Switch.Label>Microphone</Switch.Label>
			<Switch.HiddenInput />
		</Switch>
	{/if}

	{@render controls?.()}

	{#if hasSwitch}
		{#if listener.status === 'listening'}
			<p class="ml-auto flex min-w-0 items-center gap-2" role="status">
				<span class="bg-secondary-500 size-3 shrink-0 animate-pulse rounded-full"></span>
				<span class="truncate">
					{listener.heard ? `Heard: “${listener.heard}”` : hint}
				</span>
			</p>
		{:else}
			<p class="text-surface-600-400 ml-auto">Microphone is off</p>
		{/if}
	{/if}
</div>
