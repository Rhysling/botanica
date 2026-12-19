<script lang="ts">
	import { enhance } from '$app/forms';
	import Pager from '#lib/components/Pager.svelte';
	import AdminDialog from '#lib/components/AdminDialog.svelte';
	import { keepScroll } from '#lib/admin-forms.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const q = $derived(data.query);

	const href = (...extra: string[]) => {
		const s = [data.search, ...extra].filter(Boolean).join('&');
		return '/admin/availability' + (s ? '?' + s : '');
	};

	const pageUrl = (page: number) => {
		const sp = new URLSearchParams(data.search);
		if (page > 1) sp.set('page', String(page));
		else sp.delete('page');
		const s = sp.toString();
		return '/admin/availability' + (s ? '?' + s : '');
	};

	// After a failed save, show what was entered.
	const failed = $derived(form && data.editing && form.plantId === data.editing.plantId ? form : null);
	const errors: Record<string, string> = $derived(failed?.errors ?? {});
	const cell = (c: { potSizeId: number; price: string; isAvailable: boolean }) =>
		failed?.cells[c.potSizeId] ?? { price: c.price, isAvailable: c.isAvailable };
</script>

<div class="admin-bar">
	<form method="GET" action="/admin/availability">
		<label for="q">Search:</label>
		<input id="q" type="search" name="q" value={q.text} placeholder="Genus" size="10" />
		<label>Priced only: <input type="checkbox" name="priced" value="1" checked={q.pricedOnly} /></label>
		<label>Available only: <input type="checkbox" name="avail" value="1" checked={q.availableOnly} /></label>
		<span><button type="submit" class="link">Go</button>&nbsp;-&nbsp;<a href="/admin/availability">Cancel</a></span>
	</form>
	<div class="pager">
		<Pager page={q.page} pages={data.pages} urlFor={pageUrl} />
	</div>
</div>

<p class="admin-count">{data.total} plant{data.total === 1 ? '' : 's'}.</p>

{#each data.items as p (p.plantId)}
	<div class="item">
		<div class="name">
			<a href={href(`edit=${p.plantId}`)} data-sveltekit-reset="false">{p.genus} {p.species}</a>
		</div>
		<div class="value">
			<div class="available">{p.available}</div>
			<div class="not-available">{p.notAvailable}</div>
		</div>
	</div>
{:else}
	<p class="none">No plants match.</p>
{/each}

{#if data.editing}
	{@const ed = data.editing}
	<AdminDialog title="{ed.name} ({ed.plantId})" closeHref={href()}>
		{#key ed.plantId}
			<form
				method="POST"
				action="?{[data.search, `edit=${ed.plantId}`, '/save'].filter(Boolean).join('&')}"
				use:enhance={keepScroll}
			>
				<input type="hidden" name="plantId" value={ed.plantId} />
				{#if errors.form}<p class="error-box">{errors.form}</p>{/if}
				<table class="prices">
					<thead>
						<tr>
							<th scope="col">Pot Size</th>
							<th scope="col" class="price">Price</th>
							<th scope="col">Is Available</th>
						</tr>
					</thead>
					<tbody>
						{#each ed.cells as c (c.potSizeId)}
							{@const v = cell(c)}
							<tr>
								<th scope="row"><label for="price-{c.potSizeId}">{c.potDescription}</label></th>
								<td class="price">
									<input
										id="price-{c.potSizeId}"
										name="price-{c.potSizeId}"
										type="text"
										inputmode="decimal"
										value={v.price}
										class:bad={errors[c.potSizeId]}
										aria-invalid={errors[c.potSizeId] ? 'true' : undefined}
										title={errors[c.potSizeId] || undefined}
									/>
								</td>
								<td class="avail">
									<input
										type="checkbox"
										name="avail-{c.potSizeId}"
										checked={v.isAvailable}
										aria-label="{c.potDescription} is available"
									/>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
				{#if Object.keys(errors).some((k) => k !== 'form')}
					<p class="error">Prices must be between 0.01 and 998.99, or empty.</p>
				{/if}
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
		font-size: 0.9rem;
		border-top: 1px solid black;
		margin: 0.3rem 0 0;

		.name,
		.value {
			flex: 1 1 100%;
		}

		.available {
			font-size: 0.8rem;
			font-weight: bold;
		}

		.not-available {
			padding: 0 0 0 1rem;
			font-size: 0.8rem;
			color: var(--text-disabled);
		}
	}

	.none {
		text-align: center;
		margin: 3rem 0;
	}

	.prices {
		margin: 0 auto;
		border-collapse: collapse;
		font-size: 0.9rem;

		th,
		td {
			padding: 0.1rem 0.5rem;
			text-align: left;
			font-weight: normal;
		}

		thead th {
			font-weight: bold;
		}

		.price {
			text-align: right;
		}

		input[type='text'] {
			width: 5rem;
			margin: 0;
			text-align: right;
		}

		.avail {
			text-align: center;
		}

		.bad {
			border: 1px solid var(--error-primary);
			background-color: var(--error-secondary);
		}
	}

	.cancel {
		align-self: center;
	}
</style>
