<script lang="ts">
	/**
	 * The practice screen shared by all modules: microphone and sound switches,
	 * the question card with feedback, the typed-answer field, pause, and the
	 * set toggles. A module supplies what is shown as the question (`prompt`)
	 * and how its answer is written out (`answer`).
	 */
	import { onMount, type Snippet } from 'svelte';
	import { Switch } from '@skeletonlabs/skeleton-svelte';
	import { playFeedback, unlockAudio } from '#lib/audio/feedback.ts';
	import MicStatus from '#lib/components/MicStatus.svelte';
	import type { Practice } from '#lib/practice/practice.svelte.ts';
	import { formatPercent } from '#lib/practice/stats.ts';
	import { SpeechListener } from '#lib/speech/recognizer.svelte.ts';
	import { GOOGLE_CHOICE, Speaker } from '#lib/speech/speaker.svelte.ts';
	import type { Grade } from '#lib/srs/types.ts';
	import SetToggles from './SetToggles.svelte';

	interface Props {
		practice: Practice;
		title: string;
		/** The module's name in German. */
		german: string;
		statsHref: string;
		/** What one item is called: "number", "time". */
		noun: string;
		setsHeading: string;
		/** The question: what the learner has to say. */
		prompt: Snippet;
		/** The answer written out, shown once it is given or revealed. */
		answer: Snippet;
		/** The answer to an earlier item, in one line: shown under the card while the next is asked. */
		recap?: Snippet<[string]>;
		/** Replaces the typed-answer field, for modules answered another way. */
		input?: Snippet;
		/** False shows the typed-answer field although `input` is given, for items answered by typing. */
		inputActive?: boolean;
		/** Name of the collapsible group of sets, if the module's drills are not "Focused drills". */
		drillsHeading?: string;
		/** How to answer, shown under the question. */
		questionHint?: string;
		/** How to go on once the answer is shown. */
		revealedHint?: string;
		/** What to say, shown while the microphone listens. */
		micHint?: string;
		/** The answer as German text to read aloud. Adds a "Hear it" button. */
		spoken?: string;
		/** Module-specific settings, shown above the sets. */
		settings?: Snippet;
		/** Reference material for the learner: below the card, or in its own column on wide screens. */
		reference?: Snippet;
	}

	let {
		practice,
		title,
		german,
		statsHref,
		noun,
		setsHeading,
		prompt,
		answer,
		recap,
		input: customInput,
		inputActive = true,
		drillsHeading,
		questionHint = 'Say it in German, or type it',
		revealedHint = 'Say or type it to continue',
		micHint,
		spoken,
		settings,
		reference
	}: Props = $props();

	const listener = new SpeechListener();
	// Chrome's Google voice where there is one, otherwise the device's German voice.
	const speaker = new Speaker({ voice: GOOGLE_CHOICE });

	// Add ?miclog to the address to see what the recogniser is doing.
	const showMicLog = new URLSearchParams(location.search).has('miclog');
	const micLogText = $derived(
		listener.log.map((entry) => `${entry.time}  ${entry.event.padEnd(11)} ${entry.detail}`).join('\n')
	);

	let typed = $state('');
	let input = $state<HTMLInputElement>();

	/** How long a missed item's answer stays when practising by voice. */
	const AUTO_CONTINUE_MS = 4000;

	const gradeLabels: Record<Grade, string> = {
		fast: 'Fast',
		ok: 'Good',
		slow: 'Slow — it will come back soon',
		wrong: 'Missed — it will come back soon'
	};

	onMount(() => {
		listener.onspeech = (alternatives, isFinal) => practice.handleSpeech(alternatives, isFinal);
		// Every answer gets a recognition session of its own.
		practice.onvoiceused = () => listener.renew();
		practice.onfeedback = (grade) => {
			if (practice.soundEnabled) playFeedback(grade);
		};
		void practice.load().then(() => listener.init(practice.micEnabled));
		return () => {
			listener.destroy();
			speaker.destroy();
			practice.destroy();
		};
	});

	// A new item starts with an empty answer field.
	$effect(() => {
		void practice.item;
		typed = '';
	});

	// The microphone must not hear the app's own voice: it would count as an answer.
	$effect(() => {
		if (speaker.speaking) listener.suspend();
		else listener.resume();
	});

	// Hands-free practice must not wait for a tap: a held answer then continues by itself.
	$effect(() => {
		practice.autoContinueMs = listener.status === 'listening' ? AUTO_CONTINUE_MS : null;
	});

	// The voice stops with the item it belongs to.
	$effect(() => {
		void practice.item;
		void practice.paused;
		speaker.cancel();
	});

	/** Reads the answer aloud. Asking before answering shows the answer too, and counts as a miss. */
	function hear() {
		if (!spoken) return;
		practice.reveal();
		// Listening takes time: a held answer waits for it.
		practice.hold();
		speaker.speak(spoken);
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (practice.submitTyped(typed) && practice.phase !== 'correct') input?.select();
	}

	// Pausing releases the microphone; resuming takes it back if it was in use.
	let micWasListening = false;

	function pause() {
		if (practice.paused) return;
		micWasListening = listener.status === 'listening';
		if (micWasListening) listener.stop();
		practice.pause();
	}

	function resume() {
		if (!practice.paused) return;
		if (micWasListening) listener.start();
		practice.resume();
	}

	/** Pause when the learner looks away: another tab, another window. */
	function pauseWhenAway() {
		// Not while the browser is showing its microphone prompt, which also takes focus.
		if (listener.status === 'prompt' || listener.status === 'unknown') return;
		pause();
	}

	function onkeydown(event: KeyboardEvent) {
		unlockAudio();
		if (practice.held && (event.key === 'Enter' || event.key === ' ')) {
			event.preventDefault();
			practice.continue();
			return;
		}
		if (event.key !== 'Escape' || !practice.loaded) return;
		event.preventDefault();
		if (practice.paused) resume();
		else pause();
	}

	function setSound(enabled: boolean) {
		void practice.setSoundEnabled(enabled);
		// Let the user hear what they switched on.
		if (enabled) playFeedback('ok');
	}

	function setMic(enabled: boolean) {
		void practice.setMicEnabled(enabled);
		if (enabled) void listener.enable();
		else listener.stop();
	}
</script>

<!-- Browsers only allow sound after the user has interacted with the page. -->
<svelte:window onpointerdown={unlockAudio} {onkeydown} onblur={pauseWhenAway} />
<svelte:document onvisibilitychange={() => document.hidden && pauseWhenAway()} />

<svelte:head>
	<title>{title} · Deutsch Pizza</title>
</svelte:head>

<header class="flex flex-wrap items-end justify-between gap-2">
	<h1 class="h2">
		{title} <span class="text-surface-600-400 text-lg font-normal">· {german}</span>
	</h1>
	<a href={statsHref} class="btn btn-sm preset-tonal">Stats</a>
</header>

<!--
	One column on small screens; practice beside the settings on large ones;
	on wide screens the reference, if there is one, gets a column of its own at the left.
-->
<div
	class={[
		// minmax(0, …): a column may be narrower than its longest unbroken line.
		'grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start',
		reference && 'xl:grid-cols-[15rem_minmax(0,1fr)_22rem]'
	]}
>
	<div class="space-y-6">
		<MicStatus
			{listener}
			hint={micHint ?? `Listening… say the ${noun} in German`}
			onenabledchange={setMic}
		>
			{#snippet controls()}
				<Switch checked={practice.soundEnabled} onCheckedChange={(event) => setSound(event.checked)}>
					<Switch.Control>
						<Switch.Thumb />
					</Switch.Control>
					<Switch.Label>Sounds</Switch.Label>
					<Switch.HiddenInput />
				</Switch>
			{/snippet}
		</MicStatus>

		{#if !practice.loaded}
			<p>Loading…</p>
		{:else if practice.item === null}
			<p>Nothing to practise. Switch on a set.</p>
		{:else if practice.paused}
			<section
				class="card border-surface-200-800 space-y-6 border-2 p-6 text-center sm:p-10"
				aria-label="Practice paused"
			>
				<p class="h2">Paused</p>
				<p class="text-surface-600-400">
					Nothing is timed or recorded. You will continue with a new {noun}.
				</p>
				<!-- svelte-ignore a11y_autofocus -->
				<button type="button" class="btn preset-filled-primary-500" autofocus onclick={resume}>
					Resume
				</button>
				<p class="text-surface-600-400 text-sm">or press Esc</p>
			</section>
		{:else}
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
			<section
				onclick={() => practice.hold()}
				class={[
					'card relative space-y-6 overflow-hidden border-2 p-6 text-center transition-colors sm:p-10',
					practice.phase === 'correct' && 'border-success-500',
					practice.phase === 'wrong' && 'border-secondary-500',
					(practice.phase === 'question' || practice.phase === 'revealed') && 'border-surface-200-800'
				]}
				aria-label="Current {noun}"
			>
				{#if practice.held && practice.countdownMs !== null}
					<!-- Runs out as the answer's time does. -->
					<div
						class="countdown bg-primary-500 absolute top-0 left-0 h-1 w-full"
						style:animation-duration="{practice.countdownMs}ms"
						aria-hidden="true"
					></div>
				{/if}

				{@render prompt()}

				<div class="flex min-h-24 flex-col items-center justify-center gap-1" aria-live="polite">
					{#if practice.phase === 'correct'}
						{@render answer()}
						{#if practice.uncounted}
							<p class="text-surface-600-400">✓ Not counted — that took a long while</p>
						{:else if practice.held}
							<p class="text-surface-600-400">
								{practice.countdownMs === null
									? 'Missed first — it will come back soon'
									: 'Missed first — tap here to keep it on screen'}
							</p>
						{:else if practice.lastGrade}
							<p class="text-surface-600-400">✓ {gradeLabels[practice.lastGrade]}</p>
						{/if}
					{:else if practice.phase === 'revealed'}
						{@render answer()}
						<p class="text-surface-600-400">{revealedHint}</p>
					{:else if practice.phase === 'wrong'}
						<p class="font-bold">✗ “{practice.wrongAnswer}” is not it</p>
						<p class="text-surface-600-400">Try again, or show the answer</p>
					{:else}
						<p class="text-surface-600-400">{questionHint}</p>
					{/if}
				</div>

				{#if customInput && inputActive}
					{@render customInput()}
				{:else}
				<form class="mx-auto flex max-w-md gap-2" onsubmit={submit}>
					<label class="sr-only" for="answer">Your answer in German</label>
					<!-- svelte-ignore a11y_autofocus -->
					<input
						id="answer"
						class="input"
						type="text"
						placeholder="Type the {noun} in German"
						autocomplete="off"
						autocapitalize="off"
						autocorrect="off"
						spellcheck="false"
						lang="de"
						autofocus
						bind:this={input}
						bind:value={typed}
					/>
					<button type="submit" class="btn preset-filled-primary-500">Check</button>
				</form>
				{/if}

				<div class="flex justify-center gap-2">
					{#if practice.held}
						<button
							type="button"
							class="btn preset-filled-primary-500"
							title="Continue (Enter)"
							onclick={() => practice.continue()}
						>
							Continue
						</button>
					{:else if practice.phase === 'revealed'}
						<button type="button" class="btn preset-tonal" onclick={() => practice.next()}>
							Next {noun}
						</button>
					{:else}
						<button
							type="button"
							class="btn preset-tonal"
							disabled={practice.phase === 'correct'}
							onclick={() => practice.reveal()}
						>
							Show answer
						</button>
					{/if}
					{#if spoken && speaker.supported}
						<button
							type="button"
							class="btn preset-tonal"
							title="Hear how it is said. Before you answer, this also shows the answer."
							disabled={practice.phase === 'correct' && !practice.held}
							onclick={hear}
						>
							<span aria-hidden="true">🔊</span> Hear it
						</button>
					{/if}
					<button type="button" class="btn preset-tonal" title="Pause (Esc)" onclick={pause}>
						Pause
					</button>
				</div>
			</section>

			{#if recap}
				<!-- Keeps its height when empty, so the page does not jump. -->
				<div class="flex min-h-7 flex-wrap items-baseline justify-center gap-x-3 text-center">
					{#if practice.previous !== null}
						<span class="text-surface-600-400 text-sm">Before:</span>
						{@render recap(practice.previous)}
					{/if}
				</div>
			{/if}

			<p class="text-surface-600-400 text-center" role="status">
				{#if practice.sessionAnswers === 0}
					Nothing answered yet in this session
				{:else}
					This session: {practice.sessionAnswers} answered ·
					{formatPercent(practice.sessionCorrect / practice.sessionAnswers)} correct
				{/if}
			</p>
		{/if}

		{#if showMicLog}
			<details class="card border-surface-200-800 border p-4 text-sm" open>
				<summary class="cursor-pointer font-bold">Microphone log ({listener.status})</summary>
				<button
					type="button"
					class="btn btn-sm preset-tonal my-2"
					onclick={() => navigator.clipboard.writeText(micLogText)}
				>
					Copy
				</button>
				<pre class="max-h-80 overflow-auto text-xs">{micLogText}</pre>
			</details>
		{/if}

		{#if practice.loaded && reference}
			<div class="xl:hidden">{@render reference()}</div>
		{/if}
	</div>

	{#if practice.loaded && reference}
		<aside class="hidden xl:order-first xl:block">{@render reference()}</aside>
	{/if}

	{#if practice.loaded}
		<aside class="space-y-6">
			{@render settings?.()}
			<SetToggles
				heading={setsHeading}
				{drillsHeading}
				sets={practice.subject.sets}
				enabled={practice.enabledSets}
				ontoggle={(id, on) => practice.toggleSet(id, on)}
			/>
		</aside>
	{/if}
</div>

<style>
	.countdown {
		transform-origin: left;
		animation: countdown linear forwards;
	}

	@keyframes countdown {
		to {
			transform: scaleX(0);
		}
	}
</style>
