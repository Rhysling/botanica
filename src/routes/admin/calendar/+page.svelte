<script lang="ts">
	import { enhance } from '$app/forms';
	import AdminDialog from '#lib/components/AdminDialog.svelte';
	import { keepScroll } from '#lib/admin-forms.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const base = $derived(data.futureOnly ? 'future=1' : '');
	const href = (...extra: string[]) => {
		const s = [base, ...extra].filter(Boolean).join('&');
		return '/admin/calendar' + (s ? '?' + s : '');
	};

	const editId = $derived(data.editing === 'new' ? 'new' : data.editing ? String(data.editing.itemId) : '');
	const failed = $derived(form && String(form.itemId || 'new') === editId ? form : null);
	const errors: Record<string, string> = $derived(form?.errors ?? {});
	const v = $derived(
		failed?.values ??
			(data.editing && data.editing !== 'new'
				? data.editing
				: { beginDate: '', endDate: '', eventTime: '', title: '', location: '', description: '', isSpecial: false })
	);
</script>

<div class="admin-bar">
	<form method="GET" action="/admin/calendar">
		<label>
			Future only:
			<input
				type="checkbox"
				name="future"
				value="1"
				checked={data.futureOnly}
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

{#each data.items as c (c.itemId)}
	<div class="item">
		<div class="dates">
			<div class="date">{c.beginDateFormatted}</div>
			{#if c.endDate}
				<div class="date-sep">through</div>
				<div class="date">{c.endDateFormatted}</div>
			{/if}
			<div class="time">{c.eventTime}</div>
		</div>
		<div class="details">
			<div class="title"><a href={href(`edit=${c.itemId}`)} data-sveltekit-reset="false">{c.title}</a></div>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized on the server -->
			<div class="description">{@html c.descriptionHtml}</div>
			<div class="location">{c.location}</div>
			{#if c.isSpecial}<div class="is-special">Is Special</div>{/if}
		</div>
	</div>
{:else}
	<p class="empty">No listings.</p>
{/each}

{#if data.editing}
	<AdminDialog title="Add / Edit Calendar Item" closeHref={href()}>
		{#key editId}
			<form
				method="POST"
				action="?{[base, `edit=${editId}`, '/save'].filter(Boolean).join('&')}"
				use:enhance={keepScroll}
			>
				<input type="hidden" name="itemId" value={editId} />
				{#if errors.form}<p class="error-box">{errors.form}</p>{/if}
				<div class="entry">
					<span class="label">Item Id</span>
					{data.editing === 'new' ? 'New Event' : data.editing.itemId}
				</div>
				<div class="entry sm">
					<label for="beginDate" class="label">Begin Date</label>
					<input
						id="beginDate"
						name="beginDate"
						type="date"
						value={v.beginDate}
						required
						min="2000-01-01"
						max="2050-01-01"
					/>
					{#if errors.beginDate}<span class="error">{errors.beginDate}</span>{/if}
				</div>
				<div class="entry sm">
					<label for="endDate" class="label">End Date</label>
					<input id="endDate" name="endDate" type="date" value={v.endDate} min="2000-01-01" max="2050-01-01" />
					{#if errors.endDate}<span class="error">{errors.endDate}</span>{/if}
				</div>
				<div class="entry">
					<label for="eventTime" class="label">Event Time</label>
					<input id="eventTime" name="eventTime" type="text" value={v.eventTime} maxlength="200" />
				</div>
				<div class="entry">
					<label for="title" class="label">Title</label>
					<input id="title" name="title" type="text" value={v.title} required maxlength="300" />
					{#if errors.title}<span class="error">{errors.title}</span>{/if}
				</div>
				<div class="entry">
					<label for="description" class="label">Description</label>
					<textarea id="description" name="description" maxlength="10000">{v.description}</textarea>
					<small>HTML is ok.</small>
				</div>
				<div class="entry">
					<label for="location" class="label">Location</label>
					<input id="location" name="location" type="text" value={v.location} maxlength="500" />
				</div>
				<div class="entry check">
					<label><input type="checkbox" name="isSpecial" checked={v.isSpecial} /> <strong>Is Special</strong></label>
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
		display: flex;
		flex-flow: row nowrap;
		border-top: 1px solid black;
		margin: 0.5rem 0 0;
		padding: 0.25rem 0 0;
		font-size: 0.9rem;

		.dates {
			flex: 0 0 13rem;
			font-size: 0.8rem;
		}

		.date-sep {
			font-style: italic;
		}

		.time {
			margin-top: 0.25rem;
			color: var(--detail-color);
		}

		.details {
			flex: 1 1 auto;
		}

		.title {
			font-weight: bold;
		}

		.description {
			margin: 0.25rem 0;
		}

		.location {
			font-size: 0.8rem;
			color: var(--detail-color);
		}

		.is-special {
			font-size: 0.8rem;
			font-style: italic;
			color: var(--main-color);
		}

		@media screen and (max-width: 560px) {
			display: block;
		}
	}

	.empty {
		text-align: center;
		margin: 3rem 0;
	}

	small {
		font-size: 0.75rem;
	}

	.cancel {
		align-self: center;
	}
</style>
