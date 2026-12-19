<script lang="ts">
	import { enhance } from '$app/forms';
	import AdminDialog from '#lib/components/AdminDialog.svelte';
	import { keepScroll } from '#lib/admin-forms.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const base = $derived(data.includeDeleted ? 'deleted=1' : '');
	const href = (...extra: string[]) => {
		const s = [base, ...extra].filter(Boolean).join('&');
		return '/admin/links' + (s ? '?' + s : '');
	};

	const editId = $derived(data.editing === 'new' ? 'new' : data.editing ? String(data.editing.linkId) : '');
	const failed = $derived(form && String(form.linkId || 'new') === editId ? form : null);
	const errors: Record<string, string> = $derived(form?.errors ?? {});
	const v = $derived(
		failed?.values ??
			(data.editing && data.editing !== 'new'
				? { ...data.editing, sortOrder: String(data.editing.sortOrder) }
				: { title: '', url: '', description: '', sortOrder: '', isDeleted: false })
	);
</script>

<div class="admin-bar">
	<form method="GET" action="/admin/links">
		<label>
			Incl deleted:
			<input
				type="checkbox"
				name="deleted"
				value="1"
				checked={data.includeDeleted}
				onchange={(e) => e.currentTarget.form?.requestSubmit()}
			/>
		</label>
		<noscript><button type="submit" class="link">Go</button></noscript>
	</form>
	<div class="pager">
		<i class="fas fa-caret-right" aria-hidden="true"></i>
		<a href={href('edit=new')} data-sveltekit-reset="false">Add</a>
	</div>
</div>

{#each data.items as a (a.linkId)}
	<div class="item" class:is-deleted={a.isDeleted}>
		<div class="title">{a.title}{a.isDeleted ? ' (deleted)' : ''}</div>
		<div class="url"><a href={a.url} target="_blank" rel="noopener noreferrer">{a.url}</a></div>
		<div class="description">{a.description}</div>
		<div class="sort-order">Sort: {a.sortOrder}</div>
		<a class="edit-link" href={href(`edit=${a.linkId}`)} data-sveltekit-reset="false">Edit</a>
	</div>
{:else}
	<p class="empty">No listings.</p>
{/each}

{#if data.editing}
	<AdminDialog title="Add / Edit Link" closeHref={href()}>
		{#key editId}
			<form
				method="POST"
				action="?{[base, `edit=${editId}`, '/save'].filter(Boolean).join('&')}"
				use:enhance={keepScroll}
			>
				<input type="hidden" name="linkId" value={editId} />
				{#if errors.form}<p class="error-box">{errors.form}</p>{/if}
				<div class="entry">
					<span class="label">Link Id</span>
					{data.editing === 'new' ? 'New Link' : data.editing.linkId}
				</div>
				<div class="entry">
					<label for="title" class="label">Title</label>
					<input id="title" name="title" type="text" value={v.title} required maxlength="300" />
					{#if errors.title}<span class="error">{errors.title}</span>{/if}
				</div>
				<div class="entry">
					<label for="url" class="label">Url</label>
					<input id="url" name="url" type="text" inputmode="url" value={v.url} required maxlength="2000" />
					{#if errors.url}<span class="error">{errors.url}</span>{/if}
				</div>
				<div class="entry">
					<label for="description" class="label">Description</label>
					<textarea id="description" name="description" maxlength="5000">{v.description}</textarea>
				</div>
				<div class="entry xs">
					<label for="sortOrder" class="label">Sort Order</label>
					<input
						id="sortOrder"
						name="sortOrder"
						type="text"
						inputmode="numeric"
						value={v.sortOrder}
						required
						maxlength="10"
					/>
					{#if errors.sortOrder}<span class="error">{errors.sortOrder}</span>{/if}
				</div>
				<div class="entry check">
					<label><input type="checkbox" name="isDeleted" checked={v.isDeleted} /> <strong>Is Deleted</strong></label>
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
	.item {
		position: relative;
		border-top: 1px solid black;
		margin: 0.5rem 0 0;
		padding: 0.25rem 3rem 0 0;
		font-size: 0.9rem;

		.title {
			font-weight: bold;
		}

		.url,
		.sort-order {
			font-size: 0.8rem;
		}

		.description {
			margin: 0.25rem 0;
		}

		.edit-link {
			position: absolute;
			top: 0.25rem;
			right: 0;
		}
	}

	.is-deleted {
		color: var(--text-disabled);
		background-color: #f6f6f6;
	}

	.empty {
		text-align: center;
		margin: 3rem 0;
	}

	.cancel {
		align-self: center;
	}
</style>
