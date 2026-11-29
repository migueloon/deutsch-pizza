<script lang="ts">
	import { dayPartOf, type ClockTime } from '#lib/german/time.ts';

	interface Props {
		time: ClockTime;
	}

	let { time }: Props = $props();

	const CENTER = { x: 150, y: 120 };
	const RADIUS = 88;

	const hourAngle = $derived(((time.hour % 12) + time.minute / 60) * 30);
	const minuteAngle = $derived(time.minute * 6);
	const dayPart = $derived(dayPartOf(time.hour));
	const isNight = $derived(dayPart === 'nachts');

	/**
	 * A dial has no morning or evening, so the sun shows it: it rises at the
	 * right in the morning, stands above the clock at noon and sets at the left
	 * in the evening. At night there is a moon instead.
	 */
	const sun = $derived.by(() => {
		const hours = time.hour + time.minute / 60;
		// 4:00 → on the horizon at the right; 13:00 → overhead; 22:00 → on the horizon at the left.
		const angle = (Math.min(Math.max((hours - 4) / 18, 0), 1) * Math.PI);
		return { x: CENTER.x + 128 * Math.cos(angle), y: 200 - 172 * Math.sin(angle) };
	});

	const numerals = Array.from({ length: 12 }, (_, i) => {
		const angle = ((i + 1) * 30 * Math.PI) / 180;
		return {
			label: i + 1,
			x: CENTER.x + (RADIUS - 18) * Math.sin(angle),
			y: CENTER.y - (RADIUS - 18) * Math.cos(angle)
		};
	});
	const ticks = Array.from({ length: 60 }, (_, i) => ({ angle: i * 6, major: i % 5 === 0 }));

	const label = $derived(
		`Analog clock showing ${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`
	);
</script>

<svg viewBox="0 0 300 220" class="mx-auto w-full max-w-sm" role="img" aria-label={label}>
	<!-- Sun or moon: the time of day. Drawn first so the clock overlaps it at the horizon. -->
	{#if isNight}
		<g>
			<circle cx="262" cy="34" r="20" fill="#e8e8e8" />
			<circle cx="271" cy="27" r="18" class="fill-surface-50-950" />
		</g>
	{:else}
		<g transform="translate({sun.x} {sun.y})">
			{#each Array.from({ length: 12 }, (_, i) => i * 30) as ray (ray)}
				<line
					y1="-19"
					y2="-26"
					stroke="#ffce00"
					stroke-width="4"
					stroke-linecap="round"
					transform="rotate({ray})"
				/>
			{/each}
			<circle r="15" fill="#ffce00" />
		</g>
	{/if}

	<!-- Ground -->
	<rect x="0" y="212" width="300" height="5" rx="2.5" class="fill-surface-300-700" />

	<!-- Dial -->
	<circle cx={CENTER.x} cy={CENTER.y} r={RADIUS + 6} fill="#111111" />
	<circle cx={CENTER.x} cy={CENTER.y} r={RADIUS} fill="#ffffff" />
	{#each ticks as tick (tick.angle)}
		<line
			x1={CENTER.x}
			y1={CENTER.y - RADIUS + 2}
			x2={CENTER.x}
			y2={CENTER.y - RADIUS + (tick.major ? 9 : 5)}
			stroke="#111111"
			stroke-width={tick.major ? 2 : 1}
			transform="rotate({tick.angle} {CENTER.x} {CENTER.y})"
		/>
	{/each}
	{#each numerals as numeral (numeral.label)}
		<text
			x={numeral.x}
			y={numeral.y}
			fill="#111111"
			font-size="15"
			font-weight="700"
			text-anchor="middle"
			dominant-baseline="central"
		>
			{numeral.label}
		</text>
	{/each}

	<!-- Hands: short and thick for the hour, long for the minute. -->
	<line
		x1={CENTER.x}
		y1={CENTER.y + 8}
		x2={CENTER.x}
		y2={CENTER.y - 46}
		stroke="#111111"
		stroke-width="7"
		stroke-linecap="round"
		transform="rotate({hourAngle} {CENTER.x} {CENTER.y})"
	/>
	<line
		x1={CENTER.x}
		y1={CENTER.y + 12}
		x2={CENTER.x}
		y2={CENTER.y - 70}
		stroke="#dd0000"
		stroke-width="4"
		stroke-linecap="round"
		transform="rotate({minuteAngle} {CENTER.x} {CENTER.y})"
	/>
	<circle cx={CENTER.x} cy={CENTER.y} r="5" fill="#111111" />
</svg>
