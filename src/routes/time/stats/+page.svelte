<script lang="ts">
	import StatsView from '#lib/components/practice/StatsView.svelte';
	import { timeFromId, toGermanTime } from '#lib/german/time.ts';
	import { TIME_MODULE, TIME_SETS } from '#lib/modules/time/sets.ts';
</script>

<StatsView
	module={TIME_MODULE}
	title="Time"
	practiseHref="/time"
	noun="Time"
	sets={TIME_SETS}
	label={(itemId) => itemId}
	german={(itemId) => toGermanTime(timeFromId(itemId)).everyday}
/>
