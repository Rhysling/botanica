<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const base = $derived(data.includeClosed ? '' : 'closed=0');
	const href = (...extra: string[]) => {
		const s = [base, ...extra].filter(Boolean).join('&');
		return '/admin/shopping-lists' + (s ? '?' + s : '');
	};
	const money = (n: number) => n.toFixed(2);
</script>

{#if form && 'message' in form && form.message}
	<p class="error-box" role="alert">{form.message}</p>
{/if}

{#if data.detail}
	{@const d = data.detail}
	<p class="back"><a href={href()}>Back to Lists</a></p>
	<div class="top">
		<div class="user">{d.user}</div>
		<div>Last update: {d.lastUpdateFormatted}</div>
		<div>Created: {d.createdFormatted}</div>
		<div>Emailed: {d.emailedFormatted}</div>
		<div>
			List is {d.isClosed ? 'closed' : 'open'}. --
			<form
				method="POST"
				action="?{[base, `list=${d.wlId}`, '/closed'].filter(Boolean).join('&')}"
				class="inline-form"
				use:enhance
			>
				<input type="hidden" name="wlId" value={d.wlId} />
				<input type="hidden" name="value" value={d.isClosed ? '0' : '1'} />
				<button type="submit" class="link">{d.isClosed ? 'Open' : 'Close'} the List</button>
			</form>
		</div>
	</div>

	<table class="admin-table">
		<thead>
			<tr>
				<th scope="col">Plant / Pot Size</th>
				<th scope="col" class="num">Qty</th>
				<th scope="col" class="num">Price</th>
				<th scope="col" class="num">Ext</th>
				<th scope="col">Notes</th>
			</tr>
		</thead>
		<tbody>
			{#each d.plants as p (p.plantId)}
				<tr class="plant-name">
					<th scope="rowgroup" colspan="5">{p.plantName}</th>
				</tr>
				{#each p.items as w (w.potSizeId)}
					<tr>
						<td class="pot">{w.potDescription}</td>
						<td class="num">{w.qty}</td>
						<td class="num">{money(w.price)}</td>
						<td class="num">{money(w.price * w.qty)}</td>
						<td class="notes">{w.notes}</td>
					</tr>
				{/each}
			{:else}
				<tr><td colspan="5">This list is empty.</td></tr>
			{/each}
		</tbody>
		<tfoot>
			<tr>
				<td></td>
				<td class="num">{d.totalQty}</td>
				<td></td>
				<td class="num">${money(d.totalPretax)}</td>
				<td></td>
			</tr>
		</tfoot>
	</table>
	<p class="back"><a href={href()}>Back to Lists</a></p>
{:else}
	<div class="admin-bar">
		<form method="GET" action="/admin/shopping-lists">
			<input type="hidden" name="closed" value="0" disabled={data.includeClosed ? undefined : true} />
			<label>
				Incl closed:
				<input
					type="checkbox"
					checked={data.includeClosed}
					onchange={(e) => {
						const f = e.currentTarget.form;
						const hidden = f?.elements.namedItem('closed') as HTMLInputElement | null;
						if (hidden) hidden.disabled = e.currentTarget.checked;
						f?.requestSubmit();
					}}
				/>
			</label>
		</form>
	</div>

	<table class="admin-table">
		<thead>
			<tr>
				<th scope="col">Last Update<br />&nbsp;Created</th>
				<th scope="col">Name / Email</th>
				<th scope="col">Emailed</th>
				<th scope="col" class="num">Total Count</th>
				<th scope="col" class="num">Total Pretax</th>
				<th scope="col"><span class="visually-hidden">Detail</span></th>
			</tr>
		</thead>
		<tbody>
			{#each data.lists as a (a.wlId)}
				<tr class:is-closed={a.isClosed}>
					<td class="date">{a.lastUpdateFormatted}<br />&nbsp;{a.createdFormatted}</td>
					<td>{a.user}</td>
					<td class="date">{a.emailedFormatted}</td>
					<td class="num">{a.totalCount}</td>
					<td class="num">{money(a.totalPretax)}</td>
					<td><a href={href(`list=${a.wlId}`)}>Detail</a></td>
				</tr>
			{:else}
				<tr><td colspan="6" class="empty">No shopping lists.</td></tr>
			{/each}
		</tbody>
	</table>
{/if}

<style>
	.back {
		margin: 0.75rem 0;
		font-size: 0.9rem;
	}

	.top {
		font-size: 0.9rem;
		margin: 0 0 0.75rem;

		.user {
			font-weight: bold;
		}
	}

	.plant-name th {
		background-color: #fff;
		padding-top: 0.5rem;
	}

	.pot {
		padding-left: 1.5rem;
	}

	.notes {
		color: var(--detail-color);
	}

	tfoot td {
		font-weight: bold;
	}

	.date {
		white-space: nowrap;
	}

	.is-closed {
		color: var(--text-disabled);
	}

	.empty {
		text-align: center;
	}
</style>
