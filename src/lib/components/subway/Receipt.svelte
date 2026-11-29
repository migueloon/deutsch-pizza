<script lang="ts">
	import {
		FIELD_LABELS,
		describeField,
		formatPrice,
		priceOf,
		type Field,
		type Order,
		type ScoreLine
	} from '#lib/modules/subway/order.ts';

	interface Props {
		order: Order;
		/** The comparison with the ticket, or null after a free order. */
		result: ScoreLine[] | null;
		misunderstood: number;
		helpUsed: number;
	}

	let { order, result, misunderstood, helpUsed }: Props = $props();

	const right = $derived(result?.filter((line) => line.ok).length ?? 0);
	const perfect = $derived(result !== null && right === result.length);
	const ordered = $derived(
		(Object.keys(FIELD_LABELS) as Field[])
			.map((field) => ({ field, label: FIELD_LABELS[field], value: describeField(field, order) }))
			.filter((row) => row.value !== undefined)
	);
</script>

<section class="space-y-4" aria-labelledby="receipt-heading">
	<div class="text-center">
		<h2 id="receipt-heading" class="h3">
			{#if result === null}
				Guten Appetit!
			{:else if perfect}
				Perfekt! Guten Appetit!
			{:else}
				{right} of {result.length} as ordered
			{/if}
		</h2>
		<p class="text-surface-600-400">
			{formatPrice(priceOf(order))}
			{#if misunderstood > 0}· not understood {misunderstood} {misunderstood === 1 ? 'time' : 'times'}{/if}
			{#if helpUsed > 0}· help used {helpUsed} {helpUsed === 1 ? 'time' : 'times'}{/if}
		</p>
	</div>

	<div class="table-wrap">
		<table class="table text-sm">
			{#if result}
				<thead>
					<tr>
						<th><span class="sr-only">Result</span></th>
						<th>Step</th>
						<th>You ordered</th>
						<th>The ticket said</th>
					</tr>
				</thead>
				<tbody>
					{#each result as line (line.field)}
						<tr>
							<td class={line.ok ? 'text-success-600-400' : 'text-error-600-400'}>
								<span aria-hidden="true">{line.ok ? '✓' : '✗'}</span>
								<span class="sr-only">{line.ok ? 'Right' : 'Wrong'}</span>
							</td>
							<td class="text-surface-600-400">{line.label}</td>
							<td class="font-bold" lang="de">{line.got}</td>
							<td lang="de">{line.ok ? '' : line.expected}</td>
						</tr>
					{/each}
				</tbody>
			{:else}
				<tbody>
					{#each ordered as row (row.field)}
						<tr>
							<td class="text-surface-600-400">{row.label}</td>
							<td class="font-bold" lang="de">{row.value}</td>
						</tr>
					{/each}
				</tbody>
			{/if}
		</table>
	</div>
</section>
