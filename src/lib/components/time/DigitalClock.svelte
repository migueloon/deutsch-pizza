<script lang="ts">
	import { timeId, type ClockTime } from '#lib/german/time.ts';

	interface Props {
		time: ClockTime;
	}

	let { time }: Props = $props();
</script>

<p
	class="rounded-container bg-tertiary-950 text-primary-500 mx-auto w-fit px-6 py-4 font-mono text-7xl font-bold tabular-nums sm:text-8xl"
	aria-label="Digital clock showing {timeId(time)}"
>
	{timeId(time)}
</p>
