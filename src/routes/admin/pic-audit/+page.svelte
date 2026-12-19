<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<p class="section"><a href="/admin/pic-audit" data-sveltekit-reload>Refresh</a></p>

{#if form?.message}
	<p class="ok-box" role="status">{form.message}</p>
{/if}

<section class="section">
	<h2>Orphans: {data.orphanCount || 'None'}</h2>
	<p class="info">Picture files that no plant uses (replaced or deleted pictures).</p>
	{#if data.orphanCount}
		<form
			method="POST"
			action="?/archive"
			use:enhance={({ cancel }) => {
				if (!confirm(`Move ${data.orphanCount} orphan picture(s) to the orphans folder?`)) cancel();
			}}
		>
			<button type="submit" class="link">Archive Orphans</button>
		</form>
		<details>
			<summary>
				Show {data.orphanCount > data.orphanSample.length ? `the first ${data.orphanSample.length}` : 'them'}
			</summary>
			<ul class="names">
				{#each data.orphanSample as n (n)}<li>{n}.jpg</li>{/each}
			</ul>
		</details>
	{/if}
	<p class="info">Already archived: {data.oldOrphanCount}.</p>
</section>

<section class="section">
	<h2>
		Missing: {data.missingCount
			? `${data.missingCount} picture${data.missingCount === 1 ? '' : 's'} for ${data.plantsMissingPics.length} plant${data.plantsMissingPics.length === 1 ? '' : 's'}`
			: 'None'}
	</h2>
	{#if data.plantsMissingPics.length}
		<p class="info">Pictures listed on these plants have no file. Open a plant to upload or delete its pictures.</p>
		<ul class="plants">
			{#each data.plantsMissingPics as p (p.plantId)}
				<li>
					{#if p.isDeleted}
						{p.name} ({p.plantId}, deleted)
					{:else}
						<a href="/admin/plants/{p.plantId}/pictures?from=audit">{p.name}</a> ({p.plantId})
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.section {
		margin: 1rem 0;
	}

	h2 {
		font-size: 1rem;
		margin: 0 0 0.25rem;
	}

	.info {
		font-size: 0.85rem;
		margin: 0.25rem 0;
	}

	.names,
	.plants {
		font-size: 0.85rem;
		margin: 0.5rem 0 0 1.5rem;
	}

	.names {
		font-family: monospace;
	}

	details {
		font-size: 0.85rem;
		margin: 0.5rem 0;
	}
</style>
