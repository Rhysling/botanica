<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

{#if form?.message}
	<p class="ok-box" role="status">{form.message}</p>
{/if}

<p class="info">
	Flag plants in Plant Admin (the Flag field, up to two characters), then make a Word document of cards for every plant
	with that flag.
</p>

<table class="admin-table">
	<thead>
		<tr>
			<th scope="col" class="num">Flag</th>
			<th scope="col" class="num">Plants</th>
			<th scope="col">Last Update</th>
			<th scope="col">Go to List</th>
			<th scope="col">Make Cards</th>
			<th scope="col">Unflag</th>
		</tr>
	</thead>
	<tbody>
		{#each data.flags as f (f.flag)}
			<tr>
				<td class="num">{f.flag}</td>
				<td class="num">{f.plantCount}</td>
				<td>{f.lastUpdateFormatted}</td>
				<td><a href="/admin/plants?flag={encodeURIComponent(f.flag)}">Go to List</a></td>
				<td><a href="/admin/color-cards/{encodeURIComponent(f.flag)}" download data-sveltekit-reload>Make Cards</a></td>
				<td>
					<form
						method="POST"
						action="?/unflag"
						use:enhance={({ cancel }) => {
							if (!confirm(`Remove flag '${f.flag}' from all plants?`)) cancel();
						}}
					>
						<input type="hidden" name="flag" value={f.flag} />
						<button type="submit" class="link">Kill Flag {f.flag}</button>
					</form>
				</td>
			</tr>
		{:else}
			<tr><td colspan="6" class="empty">No plants are flagged.</td></tr>
		{/each}
	</tbody>
</table>

<style>
	.info {
		font-size: 0.85rem;
		margin: 0.75rem 0;
	}

	.empty {
		text-align: center;
	}
</style>
