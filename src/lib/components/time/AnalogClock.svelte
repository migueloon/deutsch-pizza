<script lang="ts">
	import { dayPartOf, type ClockTime } from '#lib/german/time.ts';
	import { SKIES } from '#lib/modules/time/dayparts.ts';

	interface Props {
		time: ClockTime;
	}

	let { time }: Props = $props();

	const CENTER = { x: 150, y: 124 };
	const RADIUS = 88;

	const hourAngle = $derived(((time.hour % 12) + time.minute / 60) * 30);
	const minuteAngle = $derived(time.minute * 6);
	const dayPart = $derived(dayPartOf(time.hour));

	/**
	 * A dial has no morning or evening, so the sky behind it shows the time of
	 * day: its colour changes from dawn to night (see dayparts.ts), with a sun or a moon.
	 */
	const STARS = [
		[30, 30, 1.6],
		[64, 62, 1.1],
		[40, 104, 1.3],
		[232, 84, 1.1],
		[268, 132, 1.5],
		[22, 176, 1.1],
		[276, 204, 1.2]
	];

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

<svg viewBox="0 0 300 248" class="mx-auto w-full max-w-xs" role="img" aria-label={label}>
	<defs>
		{#each Object.entries(SKIES) as [part, [top, bottom]] (part)}
			<linearGradient id="sky-{part}" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color={top} />
				<stop offset="1" stop-color={bottom} />
			</linearGradient>
		{/each}
	</defs>

	<!-- Sky: the time of day -->
	<rect width="300" height="248" rx="16" fill="url(#sky-{dayPart})" />
	<g transform="translate(262 38)">
		{#if dayPart === 'nachts'}
			<path d="M 6 -12.65 A 14 14 0 1 0 6 12.65 A 13 13 0 0 1 6 -12.65 Z" fill="#f2f2f2" />
		{:else}
			{#each [0, 45, 90, 135, 180, 225, 270, 315] as ray (ray)}
				<line
					y1="-15"
					y2="-20"
					stroke="#e07b00"
					stroke-width="3"
					stroke-linecap="round"
					transform="rotate({ray})"
				/>
			{/each}
			<circle r="10" fill="#ffb300" stroke="#e07b00" stroke-width="1.5" />
		{/if}
	</g>
	{#if dayPart === 'nachts'}
		{#each STARS as [x, y, r] (`${x}-${y}`)}
			<circle cx={x} cy={y} {r} fill="#f2f2f2" />
		{/each}
	{/if}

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
