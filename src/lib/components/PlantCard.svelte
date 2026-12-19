<script lang="ts">
	import type { ListedPlant } from '#lib/types.ts';

	let {
		plant,
		showPics,
		listHref = ''
	}: { plant: ListedPlant; showPics: (paths: string[]) => void; listHref?: string } = $props();

	const name = $derived(`${plant.genus} ${plant.species}`);
</script>

<article class="plant">
	{#if plant.largePics.length}
		<button type="button" class="pic" title="See larger pictures" onclick={() => showPics(plant.largePics)}>
			<img src={plant.smallPic} alt={name} width="150" height="150" loading="lazy" />
		</button>
	{:else}
		<img class="pic" src={plant.smallPic} alt={name} width="150" height="150" loading="lazy" />
	{/if}
	<div class="text">
		<h2 class="h1"><a href="/plants/{plant.slug}">{name}</a></h2>
		{#if plant.family}<div class="h2">{plant.family}</div>{/if}
		<div class="description">{plant.description}</div>
		<div class="details">
			{plant.plantZone || ''}
			{plant.plantSize || ''}
			{plant.plantType || ''}
		</div>
		<div class="permalink"><a href="/plants/{plant.slug}">Permalink</a></div>
		{#if plant.availability}
			<div class="availability">
				<span>Availability:</span>
				{#if listHref}<a href={listHref} title="Go to Shopping List">
						{plant.availability}
					</a>{:else}{plant.availability}{/if}
			</div>
		{/if}
	</div>
	{#if plant.isNwNative}
		<div class="nwn" title="Northwest Native">NWN</div>
	{/if}
</article>

<style>
	.plant {
		display: flex;
		border: 1px solid black;
		margin: 0.25rem 0;
		position: relative;
	}

	.pic {
		display: block;
		flex: 0 0 150px;
		width: 150px;
		height: 150px;
		padding: 0.25rem;
		margin: 0;
		border: none;
		border-radius: 0;
		background: none;

		img {
			display: block;
			width: 100%;
			height: 100%;
		}

		&:not(:disabled):hover {
			background: none;
		}
	}

	button.pic {
		cursor: zoom-in;
	}

	.text {
		flex: 1 1 auto;
		border-left: 1px solid black;
		padding: 0.25rem;
	}

	.h1 {
		font-size: 1rem;
		font-weight: bold;

		a,
		a:visited {
			color: inherit;
		}
	}

	.h2 {
		font-style: italic;
	}

	.description,
	.details,
	.permalink,
	.availability {
		margin: 0.5rem 0 0;
		font-size: 0.85rem;
	}

	.details {
		color: var(--detail-color);
	}

	.availability {
		color: var(--main-color);

		span {
			font-weight: bold;
		}
	}

	.nwn {
		position: absolute;
		top: 0;
		right: 0;
		padding: 0.4rem;
		font-size: 0.8rem;
		font-weight: bold;
		font-style: italic;
		color: var(--main-color);
		z-index: 2;
	}
</style>
