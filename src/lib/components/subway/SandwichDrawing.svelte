<script lang="ts">
	import { findOption } from '#lib/modules/subway/menu.ts';
	import type { Order } from '#lib/modules/subway/order.ts';

	interface Props {
		order: Order;
	}

	let { order }: Props = $props();

	const WIDTH = 320;
	const FLOOR = 150;

	/** The sandwich seen from the side, built from the bottom up as the order fills in. */
	const drawing = $derived.by(() => {
		const length = order.size === '30' ? 250 : 160;
		const x = (WIDTH - length) / 2;
		const bread = findOption('bread', order.bread)?.color;
		const layers: { y: number; height: number; color: string; inset: number }[] = [];
		let y = FLOOR;
		const add = (height: number, color: string, inset = 6) => {
			y -= height;
			layers.push({ y, height, color, inset });
		};

		const bottom = 22;
		y -= bottom;
		const bottomY = y;
		const sub = findOption('sub', order.sub);
		if (sub) add(10, sub.color, 4);
		if (order.extraMeat && sub) add(8, sub.color, 4);
		const cheese = findOption('cheese', order.cheese);
		if (cheese && cheese.id !== 'none') {
			add(5, cheese.color, 2);
			if (order.doubleCheese) add(5, cheese.color, 2);
		}
		for (const id of order.veggies ?? []) add(5, findOption('veggie', id)!.color, 8);
		const sauceY = y;
		const sauces = (order.sauces ?? []).map((id) => findOption('sauce', id)!.color);
		y -= sauces.length * 4;
		const top = 28;
		const topY = y - top;

		// A wavy line of sauce across the filling.
		const wave = (baseline: number) =>
			Array.from({ length: Math.floor((length - 24) / 8) + 1 }, (_, i) => `${x + 12 + i * 8},${baseline + (i % 2 === 0 ? -2 : 2)}`).join(' ');

		return {
			x,
			length,
			bread,
			bottomY,
			bottom,
			topY,
			top,
			layers,
			sauces: sauces.map((color, index) => ({ color, points: wave(sauceY - 2 - index * 4) }))
		};
	});

	const description = $derived(
		order.sub ? `Your sandwich so far: ${findOption('sub', order.sub)?.en}` : 'An empty counter'
	);
</script>

<svg viewBox="0 0 {WIDTH} 170" class="mx-auto w-full max-w-md" role="img" aria-label={description}>
	<!-- Counter -->
	<rect x="10" y={FLOOR} width={WIDTH - 20} height="8" rx="4" class="fill-surface-300-700" />

	<!-- Bottom half of the bread -->
	<rect
		x={drawing.x}
		y={drawing.bottomY}
		width={drawing.length}
		height={drawing.bottom}
		rx="9"
		fill={drawing.bread ?? 'none'}
		stroke={drawing.bread ? 'none' : 'currentColor'}
		stroke-dasharray="6 5"
		stroke-width="1.5"
		opacity={drawing.bread ? 1 : 0.4}
	/>

	<!-- Filling -->
	{#each drawing.layers as layer, index (index)}
		<rect
			x={drawing.x + layer.inset}
			y={layer.y}
			width={drawing.length - layer.inset * 2}
			height={layer.height}
			rx="2.5"
			fill={layer.color}
			stroke="#00000033"
			stroke-width="0.5"
		/>
	{/each}
	{#each drawing.sauces as sauce, index (index)}
		<polyline points={sauce.points} fill="none" stroke={sauce.color} stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
	{/each}

	<!-- Top half of the bread, once there is something to put it on -->
	{#if order.bread}
		<path
			d="M {drawing.x} {drawing.topY + drawing.top}
			   L {drawing.x} {drawing.topY + 16}
			   Q {drawing.x} {drawing.topY} {drawing.x + 22} {drawing.topY}
			   L {drawing.x + drawing.length - 22} {drawing.topY}
			   Q {drawing.x + drawing.length} {drawing.topY} {drawing.x + drawing.length} {drawing.topY + 16}
			   L {drawing.x + drawing.length} {drawing.topY + drawing.top} Z"
			fill={drawing.bread}
		/>
		{#if order.toasted}
			<!-- Toasted: darker crust and grill marks -->
			<path
				d="M {drawing.x} {drawing.topY + drawing.top}
				   L {drawing.x} {drawing.topY + 16}
				   Q {drawing.x} {drawing.topY} {drawing.x + 22} {drawing.topY}
				   L {drawing.x + drawing.length - 22} {drawing.topY}
				   Q {drawing.x + drawing.length} {drawing.topY} {drawing.x + drawing.length} {drawing.topY + 16}
				   L {drawing.x + drawing.length} {drawing.topY + drawing.top} Z"
				fill="#3b1d00"
				opacity="0.28"
			/>
			{#each Array.from({ length: Math.floor(drawing.length / 26) }, (_, i) => drawing.x + 24 + i * 26) as mark (mark)}
				<line x1={mark} y1={drawing.topY + 8} x2={mark + 10} y2={drawing.topY + 20} stroke="#3b1d00" stroke-width="2.5" stroke-linecap="round" opacity="0.6" />
			{/each}
		{/if}
	{/if}

	<!-- Meal: a drink and a cookie or crisps beside the sandwich -->
	{#if order.drink}
		<g transform="translate({WIDTH - 34} {FLOOR})">
			<path d="M -9 -34 L 9 -34 L 6 0 L -6 0 Z" fill={findOption('drink', order.drink)?.color} stroke="#ffffff66" stroke-width="1" />
			<line x1="2" y1="-34" x2="7" y2="-48" stroke="#dd0000" stroke-width="2" stroke-linecap="round" />
		</g>
	{/if}
	{#if order.side}
		<g transform="translate(26 {FLOOR})">
			{#if order.side === 'cookie'}
				<circle cy="-10" r="10" fill="#b9824a" />
				<circle cx="-3" cy="-12" r="1.6" fill="#4a2c12" />
				<circle cx="4" cy="-8" r="1.6" fill="#4a2c12" />
				<circle cx="1" cy="-15" r="1.6" fill="#4a2c12" />
			{:else}
				<path d="M -9 0 L -11 -24 L 11 -24 L 9 0 Z" fill="#f1c84b" stroke="#00000033" stroke-width="0.5" />
				<rect x="-7" y="-17" width="14" height="6" rx="1" fill="#dd0000" />
			{/if}
		</g>
	{/if}
</svg>
