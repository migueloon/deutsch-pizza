<script lang="ts">
	/**
	 * Checking the app's German content: every hand-written entry in one list,
	 * to be marked OK or flagged with a correction. Flags are exported as a
	 * file and applied to the source by hand; this page cannot edit the code.
	 */
	import { onMount, tick } from 'svelte';
	import VoicePicker from '#lib/components/VoicePicker.svelte';
	import {
		contentHash,
		exportFlags,
		reviewOf,
		reviewables,
		type Review,
		type Reviewable,
		type Reviews
	} from '#lib/content/review.ts';
	import { Speaker } from '#lib/speech/speaker.svelte.ts';

	const STORAGE_KEY = 'deutsch-pizza:v1:review';
	const items = reviewables();
	const speaker = new Speaker();

	let reviews = $state<Reviews>({});
	let moduleFilter = $state('');
	let topicFilter = $state('');
	let statusFilter = $state<'' | 'open' | 'ok' | 'flag'>('');
	let search = $state('');
	/** Id of the entry the keyboard acts on. */
	let selected = $state<string | null>(null);
	/** Id of the entry whose correction is being written. */
	let editing = $state<string | null>(null);
	let copied = $state(false);

	const moduleNames = [...new Set(items.map((item) => item.module))];
	const topics = $derived([
		...new Set(
			items.filter((item) => !moduleFilter || item.module === moduleFilter).map((item) => item.topic)
		)
	]);

	const statusOf = (item: Reviewable) => reviewOf(item, reviews)?.status ?? 'open';

	const shown = $derived.by(() => {
		const words = search.trim().toLowerCase();
		return items.filter(
			(item) =>
				(!moduleFilter || item.module === moduleFilter) &&
				(!topicFilter || item.topic === topicFilter) &&
				(!statusFilter || statusOf(item) === statusFilter) &&
				(!words || `${item.german} ${item.english} ${item.note}`.toLowerCase().includes(words))
		);
	});

	const progress = $derived(
		moduleNames.map((name) => {
			const own = items.filter((item) => item.module === name);
			return {
				name,
				total: own.length,
				reviewed: own.filter((item) => statusOf(item) !== 'open').length,
				flagged: own.filter((item) => statusOf(item) === 'flag').length
			};
		})
	);
	const flaggedCount = $derived(progress.reduce((sum, row) => sum + row.flagged, 0));

	onMount(() => {
		try {
			const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
			if (saved && typeof saved === 'object') reviews = saved as Reviews;
		} catch {
			// Start with nothing reviewed.
		}
		return () => speaker.destroy();
	});

	function save() {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews));
		} catch (error) {
			console.warn('Could not save the review', error);
		}
	}

	function setReview(item: Reviewable, change: Partial<Review> | null) {
		if (change === null) {
			delete reviews[item.id];
		} else {
			const before = reviewOf(item, reviews);
			reviews[item.id] = {
				status: 'ok',
				correction: before?.correction ?? '',
				comment: before?.comment ?? '',
				...change,
				hash: contentHash(item),
				at: new Date().toISOString()
			};
		}
		save();
	}

	function markOk(item: Reviewable) {
		setReview(item, { status: 'ok', correction: '', comment: '' });
		if (editing === item.id) editing = null;
	}

	async function flag(item: Reviewable) {
		if (statusOf(item) !== 'flag') setReview(item, { status: 'flag' });
		selected = item.id;
		editing = item.id;
		await tick();
		document.getElementById(`correction-${item.id}`)?.focus();
	}

	function clear(item: Reviewable) {
		setReview(item, null);
		if (editing === item.id) editing = null;
	}

	function move(by: number) {
		if (shown.length === 0) return;
		const at = shown.findIndex((item) => item.id === selected);
		const next = shown[Math.min(shown.length - 1, Math.max(0, at + by))];
		selected = next.id;
		document.getElementById(`row-${next.id}`)?.scrollIntoView({ block: 'nearest' });
	}

	function onkeydown(event: KeyboardEvent) {
		const target = event.target instanceof HTMLElement ? event.target : document.body;
		if (target.closest('input, select, textarea')) {
			// Enter or Escape finishes writing a correction.
			if (editing && (event.key === 'Enter' || event.key === 'Escape') && target.closest('[data-edit]')) {
				event.preventDefault();
				editing = null;
				target.blur();
			}
			return;
		}
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		const current = shown.find((item) => item.id === selected);
		const key = event.key.toLowerCase();
		if (key === 'arrowdown' || key === 'j') move(1);
		else if (key === 'arrowup' || key === 'k') move(-1);
		else if (!current) return;
		else if (key === 'o') {
			// Read the position first: with a status filter on, the entry leaves the list.
			const at = shown.indexOf(current);
			markOk(current);
			const next = shown.includes(current) ? shown[at + 1] : shown[at];
			if (next) {
				selected = next.id;
				document.getElementById(`row-${next.id}`)?.scrollIntoView({ block: 'nearest' });
			}
		} else if (key === 'f') void flag(current);
		else if (key === 'u') clear(current);
		else if (key === ' ') speaker.speak(current.speak);
		else return;
		event.preventDefault();
	}

	const exportText = () => JSON.stringify(exportFlags(items, reviews), null, '\t');

	function download() {
		const url = URL.createObjectURL(new Blob([exportText()], { type: 'application/json' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = 'content-review.json';
		link.click();
		URL.revokeObjectURL(url);
	}

	async function copy() {
		await navigator.clipboard.writeText(exportText());
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}

	const statusLabels = { open: 'Open', ok: 'OK', flag: 'Flagged' };
	const statusClasses = {
		open: 'preset-outlined-surface-200-800',
		ok: 'preset-filled-success-500',
		flag: 'preset-filled-secondary-500'
	};
</script>

<svelte:window {onkeydown} />

<svelte:head>
	<title>Review content · Deutsch Pizza</title>
</svelte:head>

<header class="space-y-2">
	<h1 class="h2">Review content</h1>
	<p class="text-surface-600-400 max-w-3xl">
		The German in this app was written by hand and may hold mistakes. Mark an entry OK, or flag it
		and write what it should be. Your marks stay in this browser; export the flags to have them
		corrected in the app.
	</p>
</header>

<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
	<div class="space-y-4">
		<div class="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
			<label class="label">
				<span class="label-text">Module</span>
				<select class="select" bind:value={moduleFilter} onchange={() => (topicFilter = '')}>
					<option value="">All modules</option>
					{#each moduleNames as name (name)}
						<option value={name}>{name}</option>
					{/each}
				</select>
			</label>
			<label class="label">
				<span class="label-text">Topic</span>
				<select class="select" bind:value={topicFilter}>
					<option value="">All topics</option>
					{#each topics as topic (topic)}
						<option value={topic}>{topic}</option>
					{/each}
				</select>
			</label>
			<label class="label">
				<span class="label-text">Status</span>
				<select class="select" bind:value={statusFilter}>
					<option value="">Any status</option>
					<option value="open">Open</option>
					<option value="ok">OK</option>
					<option value="flag">Flagged</option>
				</select>
			</label>
			<label class="label">
				<span class="label-text">Search</span>
				<input class="input" type="search" placeholder="German, English or note" bind:value={search} />
			</label>
		</div>

		<p class="text-surface-600-400 text-sm" role="status">{shown.length} of {items.length} entries shown</p>

		<ul class="border-surface-200-800 divide-surface-200-800 divide-y border-y">
			{#each shown as item (item.id)}
				{@const status = statusOf(item)}
				{@const review = reviewOf(item, reviews)}
				<li
					id="row-{item.id}"
					class={['scroll-my-24 px-2 py-3', selected === item.id && 'bg-surface-100-900']}
				>
					<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
					<div
						class="grid gap-x-4 gap-y-2 sm:grid-cols-[5rem_minmax(0,1fr)_auto] sm:items-start"
						onclick={() => (selected = item.id)}
					>
						<span class={['badge justify-self-start', statusClasses[status]]}>{statusLabels[status]}</span>
						<div class="min-w-0">
							<p>
								<strong lang="de">{item.german}</strong>
								{#if item.english}<span class="text-surface-600-400"> · {item.english}</span>{/if}
							</p>
							{#if item.note}<p class="text-sm">{item.note}</p>{/if}
							<p class="text-surface-600-400 text-xs">{item.module} · {item.kind} · {item.topic}</p>
						</div>
						<div class="flex gap-1">
							<button
								type="button"
								class="btn btn-sm preset-tonal"
								title="Hear it (Space)"
								aria-label="Hear “{item.speak}”"
								onclick={() => speaker.speak(item.speak)}
							>
								▶
							</button>
							<button type="button" class="btn btn-sm preset-tonal" title="OK (O)" onclick={() => markOk(item)}>
								OK
							</button>
							<button type="button" class="btn btn-sm preset-tonal" title="Flag (F)" onclick={() => flag(item)}>
								Flag
							</button>
							{#if status !== 'open'}
								<button
									type="button"
									class="btn btn-sm preset-tonal"
									title="Undo (U)"
									aria-label="Undo the mark on “{item.german}”"
									onclick={() => clear(item)}
								>
									↺
								</button>
							{/if}
						</div>
					</div>

					{#if status === 'flag' && review}
						<div class="mt-2 grid gap-2 sm:ml-24 sm:grid-cols-2" data-edit>
							<label class="label">
								<span class="label-text">It should be</span>
								<input
									id="correction-{item.id}"
									class="input"
									type="text"
									lang="de"
									placeholder={item.german}
									value={review.correction}
									oninput={(event) => setReview(item, { status: 'flag', correction: event.currentTarget.value })}
								/>
							</label>
							<label class="label">
								<span class="label-text">Comment</span>
								<input
									class="input"
									type="text"
									placeholder="What is wrong"
									value={review.comment}
									oninput={(event) => setReview(item, { status: 'flag', comment: event.currentTarget.value })}
								/>
							</label>
						</div>
					{/if}
				</li>
			{:else}
				<li class="text-surface-600-400 py-6 text-center">Nothing matches these filters.</li>
			{/each}
		</ul>
	</div>

	<aside class="space-y-6 lg:sticky lg:top-4">
		<section class="space-y-3" aria-labelledby="progress-heading">
			<h2 id="progress-heading" class="h5">Progress</h2>
			<ul class="space-y-3">
				{#each progress as row (row.name)}
					<li>
						<p class="flex justify-between gap-2">
							<strong>{row.name}</strong>
							<span>{row.reviewed} of {row.total}</span>
						</p>
						<div
							class="bg-surface-200-800 h-2 overflow-hidden rounded-full"
							role="progressbar"
							aria-label="{row.name} reviewed"
							aria-valuemin="0"
							aria-valuemax={row.total}
							aria-valuenow={row.reviewed}
						>
							<div class="bg-success-500 h-full" style:width="{(row.reviewed / row.total) * 100}%"></div>
						</div>
						{#if row.flagged > 0}
							<p class="text-surface-600-400 text-sm">{row.flagged} flagged</p>
						{/if}
					</li>
				{/each}
			</ul>
		</section>

		<section class="space-y-3" aria-labelledby="export-heading">
			<h2 id="export-heading" class="h5">Export the flags</h2>
			<p class="text-surface-600-400 text-sm">
				{flaggedCount === 0
					? 'Nothing is flagged yet.'
					: `${flaggedCount} flagged. Hand the file over to have them corrected.`}
			</p>
			<div class="flex flex-wrap gap-2">
				<button type="button" class="btn preset-filled-primary-500" disabled={flaggedCount === 0} onclick={download}>
					Download
				</button>
				<button type="button" class="btn preset-tonal" disabled={flaggedCount === 0} onclick={copy}>
					{copied ? 'Copied' : 'Copy'}
				</button>
			</div>
		</section>

		<VoicePicker {speaker} sample="Guten Tag! Das ist ein Beispiel." />

		<section class="space-y-2" aria-labelledby="keys-heading">
			<h2 id="keys-heading" class="h5">Keys</h2>
			<dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
				<dt><kbd class="kbd">↓</kbd> <kbd class="kbd">↑</kbd></dt>
				<dd>Next and previous entry</dd>
				<dt><kbd class="kbd">Space</kbd></dt>
				<dd>Hear it</dd>
				<dt><kbd class="kbd">O</kbd></dt>
				<dd>OK, and on to the next</dd>
				<dt><kbd class="kbd">F</kbd></dt>
				<dd>Flag and write the correction</dd>
				<dt><kbd class="kbd">U</kbd></dt>
				<dd>Undo the mark</dd>
			</dl>
		</section>
	</aside>
</div>
