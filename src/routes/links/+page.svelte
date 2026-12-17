<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div class="content">
	{#each data.links as l (l.linkId)}
		<div class="item">
			<div class="star">
				<img src="/assets/img/star-4.png" alt="" />
			</div>
			<div class="details">
				<h2 class="title">{l.title}</h2>
				<div class="url"><a href={l.url} target="_blank" rel="noopener">{l.url}</a></div>
				<div class="description">{l.description}</div>
			</div>
		</div>
	{:else}
		No listings.
	{/each}
</div>

<style>
	.content {
		font-size: 0.9rem;
		padding: 2rem;
		margin: 0 auto;
		max-width: 610px;
	}

	.item {
		display: flex;
		margin-bottom: 1.3rem;
	}

	.star {
		padding: 0 1rem;
	}

	.title {
		font-size: 1rem;
		font-weight: bold;
		color: var(--main-color);
	}

	.url {
		margin-bottom: 0.3rem;
		overflow-wrap: anywhere;
	}

	@media screen and (max-width: 560px) {
		.content {
			font-size: 0.8rem;
			padding: 1rem;
		}

		.item {
			display: block;
			margin-bottom: 1rem;
		}

		.star {
			display: none;
		}

		.title {
			font-size: 0.9rem;
		}
	}
</style>
