<script lang="ts">
	import { onMount } from 'svelte';
	import { Switch } from '@skeletonlabs/skeleton-svelte';
	import { playFeedback, unlockAudio } from '#lib/audio/feedback.ts';
	import MicStatus from '#lib/components/MicStatus.svelte';
	import SetToggles from '#lib/components/numbers/SetToggles.svelte';
	import { NumbersPractice } from '#lib/modules/numbers/session.svelte.ts';
	import { formatPercent } from '#lib/modules/numbers/stats.ts';
	import { SpeechListener } from '#lib/speech/recognizer.svelte.ts';
	import type { Grade } from '#lib/srs/types.ts';
	import { getProgressStore } from '#lib/storage/progress-store.ts';

	const practice = new NumbersPractice(getProgressStore());
	const listener = new SpeechListener();

	let typed = $state('');
	let input = $state<HTMLInputElement>();

	const gradeLabels: Record<Grade, string> = {
		fast: 'Fast',
		ok: 'Good',
		slow: 'Slow — it will come back soon',
		wrong: 'Missed — it will come back soon'
	};

	onMount(() => {
		listener.onspeech = (alternatives, isFinal) => practice.handleSpeech(alternatives, isFinal);
		practice.onvoiceused = () => listener.consume();
		practice.onfeedback = (grade) => {
			if (practice.soundEnabled) playFeedback(grade);
		};
		void practice.load().then(() => listener.init(practice.micEnabled));
		return () => {
			listener.destroy();
			practice.destroy();
		};
	});

	// A new number starts with an empty answer field.
	$effect(() => {
		void practice.current;
		typed = '';
	});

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
		if (enabled) listener.start();
		else listener.stop();
	}
</script>

<!-- Browsers only allow sound after the user has interacted with the page. -->
<svelte:window onpointerdown={unlockAudio} {onkeydown} onblur={pauseWhenAway} />
<svelte:document onvisibilitychange={() => document.hidden && pauseWhenAway()} />

<svelte:head>
	<title>Numbers · Deutsch Pizza</title>
</svelte:head>

<header class="flex flex-wrap items-end justify-between gap-2">
	<h1 class="h2">Numbers <span class="text-surface-600-400 text-lg font-normal">· Zahlen</span></h1>
	<a href="/numbers/stats" class="btn btn-sm preset-tonal">Stats</a>
</header>

<!-- One column on small screens; practice beside the settings on large ones. -->
<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
	<div class="space-y-6">
		<MicStatus
			{listener}
			hint="Listening… say the number in German"
			onenabledchange={setMic}
		>
			{#snippet controls()}
				<Switch
					checked={practice.soundEnabled}
					onCheckedChange={(event) => setSound(event.checked)}
				>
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
		{:else if practice.current === null}
			<p>No numbers to practise. Switch on a number set below.</p>
		{:else if practice.paused}
			<section
				class="card border-surface-200-800 space-y-6 border-2 p-6 text-center sm:p-10"
				aria-label="Practice paused"
			>
				<p class="h2">Paused</p>
				<p class="text-surface-600-400">
					Nothing is timed or recorded. You will continue with a new number.
				</p>
				<!-- svelte-ignore a11y_autofocus -->
				<button type="button" class="btn preset-filled-primary-500" autofocus onclick={resume}>
					Resume
				</button>
				<p class="text-surface-600-400 text-sm">or press Esc</p>
			</section>
		{:else}
			<section
				class={[
					'card space-y-6 border-2 p-6 text-center transition-colors sm:p-10',
					practice.phase === 'correct' && 'border-success-500',
					practice.phase === 'wrong' && 'border-secondary-500',
					(practice.phase === 'question' || practice.phase === 'revealed') && 'border-surface-200-800'
				]}
				aria-label="Current number"
			>
				<p class="font-mono text-7xl font-bold tabular-nums sm:text-9xl">{practice.current}</p>

				<div class="flex min-h-24 flex-col items-center justify-center gap-1" aria-live="polite">
					{#if practice.phase === 'correct'}
						<p class="h3">{practice.word}</p>
						{#if practice.yearWord}
							<p>As a year: <strong>{practice.yearWord}</strong></p>
						{/if}
						{#if practice.uncounted}
							<p class="text-surface-600-400">✓ Not counted — that took a long while</p>
						{:else if practice.lastGrade}
							<p class="text-surface-600-400">✓ {gradeLabels[practice.lastGrade]}</p>
						{/if}
					{:else if practice.phase === 'revealed'}
						<p class="h3">{practice.word}</p>
						{#if practice.yearWord}
							<p>As a year: <strong>{practice.yearWord}</strong></p>
						{/if}
						<p class="text-surface-600-400">Say or type it to continue</p>
					{:else if practice.phase === 'wrong'}
						<p class="font-bold">✗ “{practice.wrongAnswer}” is not it</p>
						<p class="text-surface-600-400">Try again, or show the answer</p>
					{:else}
						<p class="text-surface-600-400">Say it in German, or type it</p>
					{/if}
				</div>

				<form class="mx-auto flex max-w-md gap-2" onsubmit={submit}>
					<label class="sr-only" for="answer">Your answer in German</label>
					<!-- svelte-ignore a11y_autofocus -->
					<input
						id="answer"
						class="input"
						type="text"
						placeholder="Type the number in German"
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

				<div class="flex justify-center gap-2">
					{#if practice.phase === 'revealed'}
						<button type="button" class="btn preset-tonal" onclick={() => practice.next()}>
							Next number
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
					<button type="button" class="btn preset-tonal" title="Pause (Esc)" onclick={pause}>
						Pause
					</button>
				</div>
			</section>

			<p class="text-surface-600-400 text-center" role="status">
				{#if practice.sessionAnswers === 0}
					Nothing answered yet in this session
				{:else}
					This session: {practice.sessionAnswers} answered ·
					{formatPercent(practice.sessionCorrect / practice.sessionAnswers)} correct
				{/if}
			</p>
		{/if}
	</div>

	{#if practice.loaded}
		<aside>
			<SetToggles enabled={practice.enabledSets} ontoggle={(id, on) => practice.toggleSet(id, on)} />
		</aside>
	{/if}
</div>
