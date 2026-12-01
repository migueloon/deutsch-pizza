<script lang="ts">
	import StatsView from '#lib/components/practice/StatsView.svelte';
	import { toGermanDate, writeDate } from '#lib/german/dates.ts';
	import { DATES_MODULE, DATE_SETS, dateFromId } from '#lib/modules/dates/sets.ts';
</script>

<StatsView
	module={DATES_MODULE}
	title="Dates"
	practiseHref="/dates"
	noun="Date"
	sets={DATE_SETS}
	label={(itemId) => writeDate(dateFromId(itemId))}
	german={(itemId) => toGermanDate(dateFromId(itemId)).nominative}
/>
