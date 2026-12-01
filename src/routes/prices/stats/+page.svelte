<script lang="ts">
	import StatsView from '#lib/components/practice/StatsView.svelte';
	import { sayAmount, writeAmount } from '#lib/modules/prices/session.svelte.ts';
	import { PRICES_MODULE, PRICE_SETS } from '#lib/modules/prices/sets.ts';
</script>

<StatsView
	module={PRICES_MODULE}
	title="Prices and measures"
	practiseHref="/prices"
	noun="Amount"
	sets={PRICE_SETS}
	label={writeAmount}
	german={sayAmount}
/>
