<script lang="ts">
	import { DAY_PARTS } from '#lib/modules/time/dayparts.ts';
</script>

<!-- A reference: which day part goes with which hours, and its sky on the analog clock. -->
<section class="space-y-3" aria-labelledby="dayparts-heading">
	<h2 id="dayparts-heading" class="h5" lang="de" title="Day parts">Tageszeiten</h2>
	<!-- A row or two under the card on smaller screens; a narrow column of its own on wide ones. -->
	<ul class="grid grid-cols-2 gap-x-6 sm:grid-cols-3 xl:grid-cols-1">
		{#each DAY_PARTS as part (part.id)}
			<li class="border-surface-200-800 flex items-center gap-3 border-b py-2">
				<span
					class="border-surface-200-800 rounded-base size-6 shrink-0 border"
					style="background: linear-gradient({part.sky[0]}, {part.sky[1]})"
					aria-hidden="true"
				></span>
				<span class="min-w-0">
					<span class="block font-bold" lang="de">{part.id}</span>
					<!-- May wrap: two columns on a phone leave it little room. -->
					<span class="text-surface-600-400 block text-sm sm:whitespace-nowrap">
						{part.hours[0]}–{part.hours[1]} Uhr · {part.english}
					</span>
				</span>
			</li>
		{/each}
	</ul>
</section>
