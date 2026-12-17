<script lang="ts">
	import { goto } from '$app/navigation';
	import { plantsUrl, type PlantQuery } from '#lib/plant-query.ts';

	let { query, pages }: { query: PlantQuery; pages: number } = $props();

	const current = $derived(Math.min(query.page, pages));
	const isFirst = $derived(current <= 1);
	const isLast = $derived(current >= pages);
	const url = (page: number) => plantsUrl({ ...query, page });
</script>

<div class="pager">
	<a href={url(1)} class:disabled={isFirst} aria-disabled={isFirst} title="first"
		><i class="fas fa-angle-double-left" aria-hidden="true"></i><span class="visually-hidden">First page</span></a
	>
	<a href={url(Math.max(current - 1, 1))} class:disabled={isFirst} aria-disabled={isFirst} title="previous"
		><i class="fas fa-angle-left" aria-hidden="true"></i><span class="visually-hidden">Previous page</span></a
	>
	<select aria-label="Page" value={current} onchange={(e) => goto(url(+e.currentTarget.value))}>
		{#each { length: pages } as _, i (i)}
			<option value={i + 1}>Page {i + 1}</option>
		{/each}
	</select>
	<a href={url(Math.min(current + 1, pages))} class:disabled={isLast} aria-disabled={isLast} title="next"
		><i class="fas fa-angle-right" aria-hidden="true"></i><span class="visually-hidden">Next page</span></a
	>
	<a href={url(pages)} class:disabled={isLast} aria-disabled={isLast} title="last"
		><i class="fas fa-angle-double-right" aria-hidden="true"></i><span class="visually-hidden">Last page</span></a
	>
</div>

<style>
	.pager {
		font-size: 0.8rem;
	}

	select {
		margin: 0;
	}

	a {
		display: inline-block;
		margin: 0 0.25rem;
	}

	.disabled {
		pointer-events: none;
		cursor: default;
		color: var(--text-disabled) !important;
	}
</style>
