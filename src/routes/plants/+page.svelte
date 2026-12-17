<script lang="ts">
	import PlantFilter from '#lib/components/PlantFilter.svelte';
	import Pager from '#lib/components/Pager.svelte';
	import PlantCard from '#lib/components/PlantCard.svelte';
	import PicDialog from '#lib/components/PicDialog.svelte';
	import { page } from '$app/state';
	import { plantsUrl } from '#lib/plant-query.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let bigPics: string[] = $state([]);
</script>

{#snippet bar()}
	<div class="filter-pager">
		<PlantFilter query={data.query} />
		<div class="pager">
			<Pager page={data.query.page} pages={data.pages} urlFor={(page) => plantsUrl({ ...data.query, page })} />
		</div>
	</div>
{/snippet}

{@render bar()}

<div id="plant-list">
	{#each data.plants as p (p.plantId)}
		<PlantCard
			plant={p}
			showPics={(paths) => (bigPics = paths)}
			listHref={page.data.storeEnabled && page.data.user ? `/shopping-list?plantId=${p.plantId}` : ''}
		/>
	{:else}
		<p class="none">No plants match. <a href="/plants">Show all plants</a></p>
	{/each}
</div>

{@render bar()}

<PicDialog paths={bigPics} onclose={() => (bigPics = [])} />

<style>
	.filter-pager {
		display: flex;
		flex-flow: row wrap;
		align-items: baseline;
		font-size: 0.8rem;
		margin-top: 0.5em;
		background-color: var(--beige-lighter);
	}

	.pager {
		flex: 1 0 auto;
		text-align: right;
	}

	.none {
		text-align: center;
		margin: 3rem 0;
	}
</style>
