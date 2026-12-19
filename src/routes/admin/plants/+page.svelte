<script lang="ts">
	import { enhance } from '$app/forms';
	import Pager from '#lib/components/Pager.svelte';
	import AdminDialog from '#lib/components/AdminDialog.svelte';
	import { keepScroll } from '#lib/admin-forms.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const q = $derived(data.query);

	/** A link on this page that keeps the current filter. */
	const href = (...extra: string[]) => {
		const s = [data.search, ...extra].filter(Boolean).join('&');
		return '/admin/plants' + (s ? '?' + s : '');
	};
	/** A form action that keeps the current filter (and anything else given). */
	const act = (name: string, ...extra: string[]) => '?' + [data.search, ...extra, '/' + name].filter(Boolean).join('&');

	const pageUrl = (page: number) => {
		const sp = new URLSearchParams(data.search);
		if (page > 1) sp.set('page', String(page));
		else sp.delete('page');
		const s = sp.toString();
		return '/admin/plants' + (s ? '?' + s : '');
	};

	const editId = $derived(data.editing === 'new' ? 'new' : data.editing ? String(data.editing.plantId) : '');
	// After a failed save, show what was entered.
	const failed = $derived(form && 'values' in form && String(form.plantId || 'new') === editId ? form : null);
	const v = $derived(
		failed?.values ??
			(data.editing && data.editing !== 'new' ? data.editing : null) ?? {
				genus: '',
				species: '',
				family: '',
				description: '',
				notes: '',
				plantSize: '',
				plantType: '',
				plantZone: '',
				pictureLocation: '',
				isNwNative: false,
				flag: ''
			}
	);
	const errors: Record<string, string> = $derived(failed?.errors ?? {});
	const message = $derived(form && 'message' in form ? form.message : '');
</script>

<p class="admin-add">
	<i class="fas fa-caret-right" aria-hidden="true"></i>
	<a href={href('edit=new')}>Add Plant</a>
</p>

<div class="admin-bar plant-bar">
	<!-- Two rows: search and pager, then the toggles with Go. One column on a phone. -->
	<form method="GET" action="/admin/plants">
		<div class="group search">
			<select name="type" aria-label="Search in" value={q.type}>
				<option value="genus">genus</option>
				<option value="all">all</option>
			</select>
			<input type="search" name="q" value={q.text} placeholder="Search {q.type}" aria-label="Search text" />
			<input type="text" name="flag" value={q.flag} placeholder="Flag" aria-label="Flag" maxlength="2" size="3" />
		</div>
		<div class="group toggles">
			<label><input type="checkbox" name="listed" value="1" checked={q.listedOnly} /> Listed</label>
			<label><input type="checkbox" name="nwn" value="1" checked={q.nwNativeOnly} /> NWN</label>
			<label><input type="checkbox" name="deleted" value="1" checked={q.deletedOnly} /> Deleted</label>
			<label><input type="checkbox" name="recent" value="1" checked={q.recentFirst} /> Recent</label>
			<span class="actions">
				<button type="submit" class="link">Go</button>
				<span aria-hidden="true">·</span>
				<a href="/admin/plants?clear=1">Cancel</a>
			</span>
		</div>
	</form>
	<nav class="pager" aria-label="Pages">
		<Pager page={q.page} pages={data.pages} urlFor={pageUrl} />
	</nav>
</div>

<p class="admin-count">{data.total} plant{data.total === 1 ? '' : 's'}.</p>

{#if message}
	<p class="ok-box" role="status">{message}</p>
{/if}

{#each data.plants as p (p.plantId)}
	<div class="plant" class:listed={p.isListed} class:deleted={p.isDeleted}>
		<div class="status-box">
			{#if p.isDeleted}
				<span class="deleted-label">Deleted</span>
			{:else if p.isFeatured}
				<span class="featured">Featured</span>
			{:else}
				{#if p.isListed}
					<form method="POST" action={act('feature')} class="inline-form" use:enhance>
						<input type="hidden" name="plantId" value={p.plantId} />
						<input type="hidden" name="value" value="1" />
						<button type="submit" class="link">Feature</button>
					</form>
					<i class="fas fa-caret-up" aria-hidden="true"></i>
				{/if}
				<form method="POST" action={act('list')} class="inline-form" use:enhance>
					<input type="hidden" name="plantId" value={p.plantId} />
					<input type="hidden" name="value" value={p.isListed ? '0' : '1'} />
					<button type="submit" class="link">{p.isListed ? 'Unlist' : 'List'}</button>
				</form>
			{/if}
		</div>
		<div class="plantid-box">{p.plantId}</div>
		<img src={p.smallPic} alt="{p.genus} {p.species}" width="50" height="50" loading="lazy" />
		<div class="text">
			<div class="h1">{p.genus} {p.species}</div>
			{#if p.family}<div class="h2">{p.family}</div>{/if}
			<div class="description"><strong>Description:</strong> {p.description || 'none'}</div>
			{#if p.notes}
				<div class="description"><strong>Notes:</strong> {p.notes}</div>
			{/if}
			<div class="details">
				{p.plantZone}
				{p.plantSize}
				{p.plantType}
				{p.isNwNative ? 'NW Native' : ''}
			</div>
			<div class="description">Picture Location: {p.pictureLocation || 'none'}</div>
			<div class="description">
				{p.bigPicCount || 'No'} big picture{p.bigPicCount === 1 ? '' : 's'}.
				{#if !p.isDeleted}
					<i class="fas fa-caret-right" aria-hidden="true"></i>
					<a href="/admin/plants/{p.plantId}/pictures{data.search ? `?back=${encodeURIComponent(data.search)}` : ''}">
						Edit Pictures
					</a>
				{/if}
				<i class="fas fa-caret-right" aria-hidden="true"></i>
				<a href="/plants/{p.slug}" target="_blank">Permalink</a>
			</div>
			<div class="extra">Last update: {p.lastUpdateFormatted}. Flag: {p.flag || 'none'}.</div>
			{#if p.isDeleted}
				<div class="edit">
					<i class="fas fa-caret-right" aria-hidden="true"></i>
					<form method="POST" action={act('undelete')} class="inline-form" use:enhance>
						<input type="hidden" name="plantId" value={p.plantId} />
						<button type="submit" class="link">Undelete Plant</button>
					</form>
				</div>
			{:else}
				<div class="edit">
					<i class="fas fa-caret-right" aria-hidden="true"></i>
					<a href={href(`edit=${p.plantId}`)} data-sveltekit-reset="false">Edit Plant</a>
					<span class="spacer" aria-hidden="true">
						<i class="fas fa-caret-right"></i>
						<i class="fas fa-caret-right"></i>
						<i class="fas fa-caret-right"></i>
					</span>
					<form
						method="POST"
						action={act('delete')}
						class="inline-form"
						use:enhance={({ cancel }) => {
							if (!confirm(`Delete ${p.genus} ${p.species} (${p.plantId})?`)) cancel();
						}}
					>
						<input type="hidden" name="plantId" value={p.plantId} />
						<button type="submit" class="link">Delete Plant</button>
					</form>
				</div>
			{/if}
		</div>
	</div>
{:else}
	<p class="none">No plants match.</p>
{/each}

{#if data.pages > 1}
	<div class="admin-bar bottom-bar">
		<nav class="pager" aria-label="Pages, bottom of list">
			<Pager page={q.page} pages={data.pages} urlFor={pageUrl} />
		</nav>
	</div>
{/if}

{#if data.editing}
	<AdminDialog title="Add / Edit Plant" closeHref={href()}>
		{#key editId}
			<form method="POST" action={act('save', `edit=${editId}`)} use:enhance={keepScroll}>
				<input type="hidden" name="plantId" value={editId} />
				{#if errors.form}<p class="error-box">{errors.form}</p>{/if}
				<dl class="subhead">
					<dt>PlantId:</dt>
					<dd>{data.editing === 'new' ? 'New Plant' : data.editing.plantId}</dd>
					{#if data.editing !== 'new'}
						<dt>Last Update:</dt>
						<dd>{data.editing.lastUpdateFormatted}</dd>
					{/if}
				</dl>
				<div class="entry">
					<label for="genus" class="label">Genus</label>
					<input id="genus" name="genus" type="text" value={v.genus} required minlength="2" maxlength="200" />
					{#if errors.genus}<span class="error">{errors.genus}</span>{/if}
				</div>
				<div class="entry">
					<label for="species" class="label">Species</label>
					<input id="species" name="species" type="text" value={v.species} required minlength="2" maxlength="200" />
					{#if errors.species}<span class="error">{errors.species}</span>{/if}
				</div>
				<div class="entry">
					<label for="family" class="label">Family</label>
					<input id="family" name="family" type="text" value={v.family} maxlength="200" />
				</div>
				<div class="entry">
					<label for="description" class="label">Description</label>
					<textarea id="description" name="description" maxlength="5000">{v.description}</textarea>
				</div>
				<div class="entry">
					<label for="notes" class="label">Notes</label>
					<textarea id="notes" name="notes" maxlength="5000">{v.notes}</textarea>
				</div>
				<div class="entry sm">
					<label for="plantSize" class="label">Size</label>
					<input id="plantSize" name="plantSize" type="text" value={v.plantSize} maxlength="200" />
				</div>
				<div class="entry sm">
					<label for="plantType" class="label">Type</label>
					<input id="plantType" name="plantType" type="text" value={v.plantType} maxlength="200" />
				</div>
				<div class="entry sm">
					<label for="plantZone" class="label">Zone</label>
					<input id="plantZone" name="plantZone" type="text" value={v.plantZone} maxlength="200" />
				</div>
				<div class="entry">
					<label for="pictureLocation" class="label">Picture Location</label>
					<input id="pictureLocation" name="pictureLocation" type="text" value={v.pictureLocation} maxlength="500" />
				</div>
				<div class="entry check">
					<label>
						<input type="checkbox" name="isNwNative" checked={v.isNwNative} /> <strong>Is NW Native</strong>
					</label>
				</div>
				<div class="entry xs">
					<label for="flag" class="label">Flag</label>
					<input id="flag" name="flag" type="text" value={v.flag} maxlength="2" />
				</div>
				<div class="buttons">
					<button type="submit" class="primary">Save</button>
					<a href={href()} class="cancel">Cancel</a>
				</div>
			</form>
		{/key}
	</AdminDialog>
{/if}

<style>
	/* Filter bar: a grid of search | pager over toggles + Go; one column on a phone. */
	.plant-bar {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		grid-template-areas:
			'search pager'
			'toggles toggles';
		align-items: center;
		gap: 0.45rem 1.25rem;
		padding: 0.45rem 0.5rem;

		form {
			display: contents;
		}

		.group {
			display: flex;
			align-items: center;
			min-width: 0;
		}

		.search {
			grid-area: search;
			gap: 0.35rem;
			max-width: 24rem;

			input[type='search'] {
				flex: 1 1 8rem;
				min-width: 0;
			}

			input[name='flag'] {
				flex: 0 0 auto;
			}
		}

		.toggles {
			grid-area: toggles;
			flex-wrap: wrap;
			gap: 0.3rem 1rem;

			label {
				display: inline-flex;
				align-items: center;
				gap: 0.3rem;
			}

			input {
				margin: 0;
			}
		}

		.actions {
			display: inline-flex;
			gap: 0.35rem;
			white-space: nowrap;

			span {
				color: var(--text-disabled);
			}
		}

		.pager {
			grid-area: pager;
			text-align: right;
		}

		@media screen and (max-width: 560px) {
			grid-template-columns: minmax(0, 1fr);
			grid-template-areas: 'search' 'toggles' 'pager';

			.search {
				max-width: none;
			}

			.pager {
				text-align: left;
			}
		}
	}

	.bottom-bar {
		justify-content: flex-end;
		margin: 0.25rem 0 0;
		padding: 0.4rem 0.5rem;

		@media screen and (max-width: 560px) {
			justify-content: flex-start;
		}
	}

	.plant {
		position: relative;
		display: flex;
		border: 1px solid black;
		margin: 0.25rem 0;
		align-items: flex-start;

		img {
			display: block;
			flex: 0 0 50px;
			width: 50px;
			height: auto;
			margin: 0.25rem;
		}

		.text {
			flex: 1 1 auto;
			border-left: 1px solid black;
			padding: 0.25rem;
		}

		.h1 {
			font-weight: bold;
		}

		.h2 {
			font-style: italic;
		}

		.description {
			margin: 0.5rem 0;
			font-size: 0.85rem;
		}

		.details {
			color: var(--detail-color);
			margin: 0.5rem 0;
			font-size: 0.85rem;
		}

		.extra {
			margin: 0.5rem 0;
			font-size: 0.8rem;
		}

		.edit {
			font-size: 0.9rem;
		}

		.spacer {
			margin: 0 0.25rem;
		}

		.status-box {
			position: absolute;
			top: 0;
			right: 0;
			font-size: 0.8rem;
			padding: 0.5rem;

			.featured {
				font-style: italic;
				font-weight: bold;
			}
		}

		.plantid-box {
			position: absolute;
			bottom: 0;
			right: 0;
			font-size: 0.8rem;
			padding: 0.5rem;
		}
	}

	.listed {
		background-color: rgb(247, 255, 247);
	}

	.deleted {
		background-color: var(--error-secondary);

		.deleted-label {
			font-style: italic;
			font-weight: bold;
		}
	}

	.none {
		text-align: center;
		margin: 3rem 0;
	}

	.subhead {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0 0.5rem;
		font-size: 0.9rem;
		margin: 0 0 1rem;

		dd {
			margin: 0;
		}
	}

	.cancel {
		align-self: center;
	}
</style>
