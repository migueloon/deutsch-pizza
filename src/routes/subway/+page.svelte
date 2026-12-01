<script lang="ts">
	import { onMount } from 'svelte';
	import { Switch } from '@skeletonlabs/skeleton-svelte';
	import { playFeedback, unlockAudio } from '#lib/audio/feedback.ts';
	import MicStatus from '#lib/components/MicStatus.svelte';
	import VoicePicker from '#lib/components/VoicePicker.svelte';
	import Receipt from '#lib/components/subway/Receipt.svelte';
	import SandwichDrawing from '#lib/components/subway/SandwichDrawing.svelte';
	import Ticket from '#lib/components/subway/Ticket.svelte';
	import { SubwaySimulator, type SubwayOption } from '#lib/modules/subway/simulator.svelte.ts';
	import { SpeechListener } from '#lib/speech/recognizer.svelte.ts';
	import { Speaker } from '#lib/speech/speaker.svelte.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const sim = new SubwaySimulator(getProgressStore());
	const listener = new SpeechListener();
	const speaker = new Speaker();

	let typed = $state('');
	let input = $state<HTMLInputElement>();
	let chat = $state<HTMLElement>();
	/** Employee lines whose text was revealed while "Employee text" is off. */
	let revealed = $state<number[]>([]);

	const switches: { id: SubwayOption; label: string; description: string }[] = [
		{ id: 'ticket', label: 'Order ticket', description: 'Order what the ticket says' },
		{ id: 'curveballs', label: 'Curveballs', description: 'Sold out, extras, receipt …' },
		{ id: 'voice', label: 'Employee voice', description: 'Spoken aloud in German' },
		{ id: 'text', label: 'Employee text', description: 'Off: listen only' }
	];

	onMount(() => {
		listener.onspeech = (alternatives, isFinal) => sim.handleSpeech(alternatives, isFinal);
		sim.onvoiceused = () => listener.consume();
		sim.onsay = (text) => {
			if (sim.options.voice) speaker.speak(text);
		};
		sim.onfinish = (perfect) => {
			if (sim.soundEnabled) playFeedback(perfect === false ? 'slow' : 'fast');
		};
		void sim.load().then(() => listener.init(sim.micEnabled));
		return () => {
			listener.destroy();
			speaker.destroy();
		};
	});

	// The microphone must not hear the employee: stop hearing while they speak.
	$effect(() => {
		if (speaker.speaking) listener.suspend();
		else listener.resume();
	});

	// Keep the newest line of the conversation in view.
	$effect(() => {
		void sim.lines.length;
		chat?.scrollTo({ top: chat.scrollHeight });
	});

	function start() {
		unlockAudio();
		revealed = [];
		typed = '';
		sim.start();
		input?.focus();
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (typed.trim() === '') return;
		sim.answer(typed, 'typed');
		typed = '';
	}

	function repeat() {
		const last = sim.lines.findLast((line) => line.who === 'employee');
		if (last) speaker.speak(last.text);
	}

	function setOption(id: SubwayOption, value: boolean) {
		void sim.setOption(id, value);
		if (id === 'voice' && !value) speaker.cancel();
	}

	function setMic(enabled: boolean) {
		void sim.setMicEnabled(enabled);
		if (enabled) void listener.enable();
		else listener.stop();
	}

	function setSound(enabled: boolean) {
		void sim.setSoundEnabled(enabled);
		if (enabled) playFeedback('ok');
	}
</script>

<svelte:window onpointerdown={unlockAudio} onkeydown={unlockAudio} />

<svelte:head>
	<title>Subway · Deutsch Pizza</title>
</svelte:head>

<header class="flex flex-wrap items-end justify-between gap-2">
	<div>
		<h1 class="h2">Subway <span class="text-surface-600-400 text-lg font-normal">· Bestellen</span></h1>
		<p class="text-surface-600-400 text-sm">A practice simulator. Not affiliated with Subway.</p>
	</div>
	<a href="/subway/stats" class="btn btn-sm preset-tonal">Stats</a>
</header>

<!-- One column on small screens; ticket, counter and settings side by side on wide ones. -->
<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[16rem_minmax(0,1fr)_22rem]">
	<div class="space-y-6">
		<MicStatus {listener} hint="Listening… answer in German" onenabledchange={setMic}>
			{#snippet controls()}
				<Switch checked={sim.soundEnabled} onCheckedChange={(event) => setSound(event.checked)}>
					<Switch.Control>
						<Switch.Thumb />
					</Switch.Control>
					<Switch.Label>Sounds</Switch.Label>
					<Switch.HiddenInput />
				</Switch>
			{/snippet}
		</MicStatus>

		<section class="card border-surface-200-800 space-y-4 border-2 p-4 sm:p-6" aria-label="At the counter">
			{#if !sim.loaded}
				<p>Loading…</p>
			{:else if sim.phase === 'idle'}
				<div class="space-y-4 py-6 text-center">
					<p class="text-5xl" aria-hidden="true">🥪</p>
					<p class="h4">You are next in line</p>
					<p class="text-surface-600-400 mx-auto max-w-md">
						The employee asks the questions in German; you answer by voice or by typing.
						{sim.options.ticket ? 'Order exactly what your ticket says.' : 'Order whatever you like.'}
						You can always say “Wie bitte?” or “Was gibt es?”.
					</p>
					<button type="button" class="btn preset-filled-primary-500" onclick={start}>
						Bestellung starten
					</button>
				</div>
			{:else}
				<SandwichDrawing order={sim.order} />

				{#if sim.phase === 'done'}
					<Receipt
						order={sim.order}
						result={sim.result}
						misunderstood={sim.misunderstood}
						helpUsed={sim.helpUsed}
					/>
					<div class="text-center">
						<!-- svelte-ignore a11y_autofocus -->
						<button type="button" class="btn preset-filled-primary-500" autofocus onclick={start}>
							Neue Bestellung
						</button>
					</div>
				{:else}
					<div
						class="bg-surface-200-800 h-1.5 overflow-hidden rounded-full"
						role="progressbar"
						aria-label="Progress of the order"
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={Math.round(sim.progress * 100)}
					>
						<div class="bg-primary-500 h-full transition-all" style="width: {sim.progress * 100}%"></div>
					</div>

					<ol
						class="h-56 space-y-2 overflow-y-auto pr-1"
						aria-label="Conversation"
						aria-live="polite"
						bind:this={chat}
					>
						{#each sim.lines as line, index (index)}
							{@const hidden = line.who === 'employee' && !sim.options.text && !revealed.includes(index)}
							<li class={['flex', line.who === 'you' && 'justify-end']}>
								<p
									class={[
										'rounded-container max-w-[85%] px-3 py-2',
										line.who === 'you' ? 'preset-filled-primary-500' : 'preset-filled-surface-100-900'
									]}
									lang="de"
								>
									<span class="sr-only">{line.who === 'you' ? 'You:' : 'Employee:'}</span>
									{#if hidden}
										<button type="button" class="anchor" onclick={() => revealed.push(index)}>
											🔊 Show text
										</button>
									{:else}
										{line.text}
									{/if}
								</p>
							</li>
						{/each}
					</ol>

					<form class="flex gap-2" onsubmit={submit}>
						<label class="sr-only" for="answer">Your answer in German</label>
						<input
							id="answer"
							class="input"
							type="text"
							placeholder="Answer in German"
							autocomplete="off"
							autocapitalize="off"
							autocorrect="off"
							spellcheck="false"
							lang="de"
							bind:this={input}
							bind:value={typed}
						/>
						<button type="submit" class="btn preset-filled-primary-500">Send</button>
					</form>

					{#if sim.hint}
						<p class="text-center" role="status">
							<span class="text-surface-600-400">For example:</span>
							<strong lang="de">{sim.hint}</strong>
						</p>
					{/if}

					<div class="flex flex-wrap justify-center gap-2">
						<button type="button" class="btn preset-tonal" onclick={repeat} disabled={!speaker.supported}>
							Hear again
						</button>
						<button type="button" class="btn preset-tonal" onclick={() => sim.showHint()}>Hint</button>
						<button type="button" class="btn preset-tonal" onclick={() => (speaker.cancel(), sim.abandon())}>
							Leave the shop
						</button>
					</div>
				{/if}
			{/if}
		</section>
	</div>

	{#if sim.loaded}
		<aside class="space-y-3 xl:order-first">
			{#if sim.ticket && sim.phase !== 'idle'}
				<Ticket ticket={sim.ticket} curveballs={sim.options.curveballs} />
			{:else}
				<section class="card preset-filled-surface-100-900 space-y-2 p-4">
					<h2 class="h5">Your order</h2>
					<p class="text-sm opacity-70">
						{#if sim.phase === 'idle' && sim.options.ticket}
							Your ticket appears when you start.
						{:else}
							A free order: have whatever you like.
						{/if}
					</p>
				</section>
			{/if}
		</aside>

		<aside class="space-y-6 lg:col-start-2 lg:row-start-1 xl:col-start-3">
			<section class="space-y-3" aria-labelledby="options-heading">
				<h2 id="options-heading" class="h5">Round</h2>
				<ul>
					{#each switches as item (item.id)}
						<li class="border-surface-200-800 border-b">
							<Switch
								class="w-full justify-between gap-4 py-3"
								checked={sim.options[item.id]}
								onCheckedChange={(event) => setOption(item.id, event.checked)}
							>
								<Switch.Label class="min-w-0">
									<span class="block font-bold">{item.label}</span>
									<span class="text-surface-600-400 block truncate text-sm font-normal">
										{item.description}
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
				<p class="text-surface-600-400 text-sm">Ticket and curveballs apply from the next order.</p>
			</section>

			{#if sim.options.voice}
				<VoicePicker {speaker} sample="Hallo! Was darf es sein?" />
			{/if}
		</aside>
	{/if}
</div>
