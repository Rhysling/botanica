<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const plant = $derived(data.plant);
</script>

<svelte:head>
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Botanica" />
	<meta property="og:title" content={data.name} />
	<meta property="og:description" content={data.description} />
	<meta property="og:url" content={data.canonical} />
	<meta property="og:image" content={data.ogImage} />
</svelte:head>

{#if data.status === 'deleted'}
	<div class="status">
		This plant is deleted.
		<form method="POST" action="/admin/plants?/undelete" use:enhance>
			<input type="hidden" name="plantId" value={plant.plantId} />
			<input type="hidden" name="return" value="plant" />
			<button type="submit" class="link">Undelete</button>
		</form>
	</div>
{:else if data.status === 'unlisted'}
	<p class="status">This plant is not currently listed.</p>
{/if}

<article class="plant">
	<div class="top">
		<img src={plant.smallPic} alt={data.name} width="150" height="150" />
		<h2 class="title">
			<span class="genus">{data.line1}</span>
			{#if data.line2}<span class="species">{data.line2}</span>{/if}
			{#if plant.family}<span class="family">{plant.family}</span>{/if}
		</h2>
	</div>
	<div class="description">{plant.description}</div>
	<div class="details">
		{plant.plantZone || ''}
		{plant.plantSize || ''}
		{plant.plantType || ''}
		{#if plant.isNwNative}<span class="nwn">Northwest Native.</span>{/if}
	</div>
	{#if plant.availability}
		<div class="availability"><span>Availability:</span> {plant.availability}</div>
	{/if}

	{#each plant.largePics as src, i (src)}
		<img class="bigpic" {src} alt="{data.name}, picture {i + 1}" loading={i ? 'lazy' : 'eager'} />
	{/each}

	<p class="back"><a href="/plants">See all plants</a></p>
</article>

<style>
	.status {
		margin: 1rem 3rem 0;
		padding: 0.5rem;
		text-align: center;
		background-color: var(--error-secondary);

		form {
			display: inline;
			margin-left: 0.5rem;
		}
	}

	.plant {
		margin: 2rem 3rem;
	}

	.top {
		display: flex;
		align-items: center;
		text-wrap: balance;

		img {
			width: 150px;
			height: auto;
			margin: 0 1rem 0 0;
		}
	}

	.title {
		font-family: var(--title-font);
		font-weight: bold;
		text-align: center;
		width: 100%;
		margin: 0 0 0 1rem;

		span {
			display: block;
		}

		.genus {
			font-size: 3rem;
		}

		.species {
			font-size: 2.5rem;
		}

		.family {
			font-size: 1rem;
			font-style: italic;
		}
	}

	.description,
	.details,
	.availability {
		margin: 1rem 0 0;
	}

	.details {
		color: var(--detail-color);

		.nwn {
			font-weight: bold;
			font-style: italic;
			color: var(--main-color);
		}
	}

	.availability {
		color: var(--main-color);

		span {
			font-weight: bold;
		}
	}

	.bigpic {
		display: block;
		width: min(750px, 100%);
		height: auto;
		margin: 1rem auto;
		border: 1px solid var(--main-color);
	}

	.back {
		margin-top: 1.5rem;
		text-align: center;
	}

	@media screen and (max-width: 560px) {
		.plant {
			margin: 1rem;
		}

		.top {
			display: block;

			img {
				display: block;
				margin: 0 auto 1rem;
			}
		}

		.title {
			margin: 0 auto 1rem;

			.genus {
				font-size: 2rem;
			}

			.species {
				font-size: 1.5rem;
			}
		}

		.description,
		.details,
		.availability {
			font-size: 0.9rem;
		}
	}
</style>
