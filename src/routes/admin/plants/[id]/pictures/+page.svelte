<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import PictureDrop from '#lib/components/PictureDrop.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const p = $derived(data.plant);
	/** Form actions keep this page's query (where Back goes), minus any earlier action marker. */
	const act = (name: string) => {
		const sp = new URLSearchParams(page.url.search);
		for (const k of [...sp.keys()]) if (k.startsWith('/')) sp.delete(k);
		return '?' + [sp.toString(), '/' + name].filter(Boolean).join('&');
	};
</script>

<p class="back"><a href={data.back.href}>{data.back.label}</a></p>

<h2 class="name">
	{p.genus}
	{p.species} <span class="id">(Plant Id {p.plantId})</span>
</h2>
<p class="links"><a href="/plants/{p.slug}" target="_blank">Permalink</a></p>

{#if form && 'error' in form && form.error}
	<p class="error-box" role="alert">{form.error}</p>
{:else if form && 'message' in form && form.message}
	<p class="ok-box" role="status">{form.message}</p>
{/if}

<h3>Small Picture - Only One</h3>
<div class="gallery">
	{#if data.pictures.small}
		<figure>
			<img src={data.pictures.small.url} alt="{p.genus} {p.species}, small picture" />
			<figcaption>
				<form
					method="POST"
					action={act('delete')}
					use:enhance={({ cancel }) => {
						if (!confirm('Remove the small picture?')) cancel();
					}}
				>
					<input type="hidden" name="picId" value="0" />
					<button type="submit" class="link">Delete</button>
				</form>
			</figcaption>
		</figure>
	{:else}
		<figure>
			<img src="/assets/img/no-pic.jpg" alt="" />
			<figcaption>None</figcaption>
		</figure>
	{/if}
	<PictureDrop
		action={act('upload')}
		type="sm"
		label="Drop new small picture here or click to search for file."
		maxMb={data.maxMb}
	/>
</div>

<h3>Big Pictures</h3>
<div class="gallery">
	{#each data.pictures.large as bp (bp.url)}
		<figure>
			<a href={bp.url} target="_blank">
				<img src={bp.url} alt="{p.genus} {p.species}, picture {bp.picId}" loading="lazy" />
			</a>
			<figcaption>
				{bp.picId} -
				<form
					method="POST"
					action={act('delete')}
					use:enhance={({ cancel }) => {
						if (!confirm(`Remove big picture ${bp.picId}?`)) cancel();
					}}
				>
					<input type="hidden" name="picId" value={bp.picId} />
					<button type="submit" class="link">Delete</button>
				</form>
			</figcaption>
		</figure>
	{/each}
	<PictureDrop
		action={act('upload')}
		type="lg"
		label="Drop new big picture here or click to search for file."
		maxMb={data.maxMb}
	/>
</div>

<p class="note">
	Pictures go up as they are: size them before uploading (JPEG, up to {data.maxMb} MB). Deleting only takes a picture off
	the plant; the file stays until Pic Audit archives it.
</p>
<p class="back"><a href={data.back.href}>{data.back.label}</a></p>

<style>
	.back {
		margin: 0.75rem 0;
		font-size: 0.9rem;
	}

	.name {
		font-size: 1.2rem;
		margin: 0.5rem 0 0;

		.id {
			font-size: 0.85rem;
			font-weight: normal;
		}
	}

	.links {
		font-size: 0.85rem;
		margin: 0.25rem 0 0.75rem;
	}

	h3 {
		font-size: 1rem;
		margin: 1rem 0 0.5rem;
	}

	.gallery {
		display: flex;
		flex-flow: row wrap;
		gap: 1rem;
		align-items: flex-start;
	}

	figure {
		margin: 0;
		width: 150px;
		text-align: center;

		img {
			display: block;
			width: 150px;
			height: 150px;
			object-fit: contain;
			border: 1px solid #ccc;
			background-color: #fff;
		}

		figcaption {
			font-size: 0.8rem;
			margin-top: 0.25rem;
		}

		form {
			display: inline;
		}
	}

	.note {
		font-size: 0.8rem;
		color: #666;
		margin: 1.5rem 0 0;
	}
</style>
