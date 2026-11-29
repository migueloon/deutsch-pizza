<script lang="ts">
	import { MENU, findOption, type Category } from '#lib/modules/subway/menu.ts';
	import type { Ticket } from '#lib/modules/subway/order.ts';

	interface Props {
		ticket: Ticket;
		/** Show how to react to things the employee may offer. */
		curveballs: boolean;
	}

	let { ticket, curveballs }: Props = $props();

	const en = (category: Category, id: string | undefined) => findOption(category, id)?.en ?? '';

	/** In English on purpose: finding the German is the exercise. */
	function several(category: Category, chosen: string[], none: string): string {
		const all = MENU[category].map((item) => item.id);
		if (chosen.length === 0) return none;
		const missing = all.filter((id) => !chosen.includes(id));
		if (missing.length === 0) return 'Everything';
		const list = (ids: string[]) => ids.map((id) => en(category, id).toLowerCase()).join(', ');
		if (missing.length <= 2 && chosen.length > missing.length) return `Everything except ${list(missing)}`;
		const text = list(chosen);
		return text[0].toUpperCase() + text.slice(1);
	}

	const rows = $derived([
		['🥪', 'Sandwich', en('sub', ticket.sub)],
		['📏', 'Size', ticket.size === '30' ? 'Footlong (30 cm)' : '15 cm'],
		['🥖', 'Bread', en('bread', ticket.bread)],
		['🧀', 'Cheese', en('cheese', ticket.cheese)],
		['🔥', 'Toasted', ticket.toasted ? 'Yes' : 'No'],
		['🥬', 'Vegetables', several('veggie', ticket.veggies, 'None')],
		['🥫', 'Sauce', several('sauce', ticket.sauces, 'None')],
		['🧂', 'Salt and pepper', ticket.seasoning ? 'Yes' : 'No'],
		['🥤', 'As a meal', ticket.meal ? `Yes: ${en('drink', ticket.drink)} and ${en('side', ticket.side).toLowerCase()}` : 'No'],
		['🛍️', 'Where', ticket.where === 'togo' ? 'Take away' : 'Eat in'],
		['💳', 'Pay', ticket.payment === 'card' ? 'By card' : 'Cash']
	]);
	const offers = $derived([
		['Extras (meat, cheese)', ticket.extras ? 'Yes, please' : 'No, thanks'],
		['Points card', "You don't have one"],
		['Receipt', ticket.receipt ? 'Yes, please' : 'No, thanks']
	]);
</script>

<section class="card preset-filled-surface-100-900 space-y-3 p-4" aria-labelledby="ticket-heading">
	<h2 id="ticket-heading" class="h5">Your order</h2>
	<dl class="space-y-2 text-sm">
		{#each rows as [icon, label, value] (label)}
			<div class="flex gap-2">
				<span aria-hidden="true">{icon}</span>
				<div class="min-w-0">
					<dt class="text-xs opacity-70">{label}</dt>
					<dd class="font-bold">{value}</dd>
				</div>
			</div>
		{/each}
	</dl>
	{#if curveballs}
		<h3 class="h6 border-surface-200-800 border-t pt-3">If they ask</h3>
		<dl class="space-y-2 text-sm">
			{#each offers as [label, value] (label)}
				<div>
					<dt class="text-xs opacity-70">{label}</dt>
					<dd class="font-bold">{value}</dd>
				</div>
			{/each}
		</dl>
	{/if}
</section>
