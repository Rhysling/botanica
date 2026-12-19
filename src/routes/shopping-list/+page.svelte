<script lang="ts">
	import { enhance } from '$app/forms';
	import PicDialog from '#lib/components/PicDialog.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let potPics: string[] = $state([]);

	const money = (n: number) => n.toFixed(2);
	const plantQuery = $derived(data.signedIn && data.selected ? `plantId=${data.selected.plantId}` : '');
	const act = (name: string) => '?' + [plantQuery, '/' + name].filter(Boolean).join('&');

	const groups = $derived.by(() => {
		if (!data.signedIn) return [];
		const out: { plantId: number; plantName: string; lines: typeof data.lines }[] = [];
		for (const l of data.lines) {
			let g = out.find((x) => x.plantId === l.plantId);
			if (!g) out.push((g = { plantId: l.plantId, plantName: l.plantName, lines: [] }));
			g.lines.push(l);
		}
		return out;
	});
	const subtotal = $derived(data.signedIn ? data.lines.reduce((t, l) => t + l.qty * l.price, 0) : 0);
	const taxRate = $derived(data.signedIn ? data.taxRate : 0);

	// Every action result is one of these shapes.
	const f = $derived(form as { error?: string; plantId?: number; potSizeId?: number; sent?: boolean } | null);
	const errorFor = (plantId: number, potSizeId: number) =>
		f?.error && f.plantId === plantId && f.potSizeId === potSizeId ? f.error : '';
	const generalError = $derived(f?.error && !f.plantId ? f.error : '');
</script>

<div class="container">
	{#if !data.signedIn}
		<div class="intro">
			<h2 class="title">Shop Online</h2>
			<p>
				<strong>Botanica Plants</strong> are available for pickup in the Wallingford neighborhood (Seattle, WA).
			</p>
			<p>
				Create your &quot;shopping list&quot; here. We will prepare your order, coordinate with you on any changes or
				adjustments, and let you know when it is ready for pickup. There is no obligation, and no payment is due online.
			</p>
			<p class="center"><a href="/signin?next=%2Fshopping-list">Sign in to start your shopping list</a></p>
		</div>
	{:else if f?.sent}
		<div class="result" role="status">
			<p>The list is sent to Pamela with a copy to you.</p>
			<p>Check your email.</p>
			<p><a href="/">Home</a></p>
		</div>
	{:else}
		<div class="content">
			<button type="button" class="link pot-sizes" onclick={() => (potPics = ['/assets/img/pot-size-comparison.jpg'])}>
				pot sizes
			</button>
			<h2 class="title">Shopping List for {data.who}</h2>

			<table class="list">
				<thead>
					<tr>
						<th scope="col" class="description">Plant / Pot Size</th>
						<th scope="col" class="qty">Qty</th>
						<th scope="col" class="num">Price</th>
						<th scope="col" class="num">Ext</th>
						<th scope="col"><span class="visually-hidden">Change</span></th>
					</tr>
				</thead>
				<tbody>
					{#each groups as g (g.plantId)}
						<tr class="plant-name"><th scope="rowgroup" colspan="5">{g.plantName}</th></tr>
						{#each g.lines as w (w.potSizeId)}
							{@const fid = `q-${w.plantId}-${w.potSizeId}`}
							<tr class="item">
								<td class="description">
									<label for={fid}>{w.potDescription}</label>
									{#if !w.isCurrentlyAvailable}<span class="note">(not available now)</span>{/if}
									{#if errorFor(w.plantId, w.potSizeId)}<div class="error">{errorFor(w.plantId, w.potSizeId)}</div>{/if}
								</td>
								<td class="qty">
									<input
										id={fid}
										form="f-{fid}"
										name="qty"
										type="number"
										inputmode="numeric"
										min="0"
										max="99"
										value={w.qty}
										required
									/>
								</td>
								<td class="num">{money(w.price)}</td>
								<td class="num">{money(w.price * w.qty)}</td>
								<td class="edit">
									<form
										id="f-{fid}"
										method="POST"
										action={act('update')}
										use:enhance={() =>
											async ({ update }) =>
												update({ reset: false })}
									>
										<input type="hidden" name="plantId" value={w.plantId} />
										<input type="hidden" name="potSizeId" value={w.potSizeId} />
										<button type="submit" class="icon" title="Save new quantity">
											<i class="fas fa-save" aria-hidden="true"></i><span class="visually-hidden">
												Save quantity of {g.plantName}, {w.potDescription}
											</span>
										</button>
									</form>
									<form method="POST" action={act('remove')} use:enhance>
										<input type="hidden" name="plantId" value={w.plantId} />
										<input type="hidden" name="potSizeId" value={w.potSizeId} />
										<button type="submit" class="icon" title="Remove">
											<i class="fas fa-trash" aria-hidden="true"></i><span class="visually-hidden">
												Remove {g.plantName}, {w.potDescription}
											</span>
										</button>
									</form>
								</td>
							</tr>
						{/each}
					{:else}
						<tr><td colspan="5" class="empty">Your list is empty. Add a plant below.</td></tr>
					{/each}
				</tbody>
				<tfoot>
					<tr>
						<th scope="row" colspan="3">Subtotal</th>
						<td class="num">{money(subtotal)}</td>
						<td></td>
					</tr>
					<tr>
						<th scope="row" colspan="3">Estimated tax @ {(taxRate * 100).toFixed(2)}%</th>
						<td class="num">{money(subtotal * taxRate)}</td>
						<td></td>
					</tr>
					<tr class="grand-total">
						<th scope="row" colspan="3">Projected Total</th>
						<td class="num">${money(subtotal * (1 + taxRate))}</td>
						<td></td>
					</tr>
				</tfoot>
			</table>

			<section class="add">
				<h3>Add a Plant</h3>
				<form method="GET" action="/shopping-list" data-sveltekit-reset="false">
					<select
						name="plantId"
						aria-label="Plant to add"
						value={data.selected?.plantId ?? ''}
						onchange={(e) => e.currentTarget.form?.requestSubmit()}
					>
						<option value="">[select plant to add]</option>
						{#each data.plants as p (p.plantId)}
							<option value={p.plantId}>{p.plantName}</option>
						{/each}
					</select>
					<noscript><button type="submit">Show</button></noscript>
				</form>

				{#if data.selected}
					{#each data.pots as a (a.potSizeId)}
						{@const fid = `a-${a.potSizeId}`}
						<form method="POST" action={act('add')} class="add-item" use:enhance>
							<input type="hidden" name="plantId" value={data.selected.plantId} />
							<input type="hidden" name="potSizeId" value={a.potSizeId} />
							<label for={fid} class="description">{a.potDescription}</label>
							<input
								id={fid}
								name="qty"
								type="number"
								inputmode="numeric"
								min="1"
								max="99"
								required
								placeholder="Qty"
							/>
							<span class="num">{money(a.price)}</span>
							<button type="submit" class="icon" title="Add plant">
								<i class="fas fa-plus" aria-hidden="true"></i><span class="visually-hidden">
									Add {a.potDescription}
								</span>
							</button>
							{#if errorFor(data.selected.plantId, a.potSizeId)}<div class="error">
									{errorFor(data.selected.plantId, a.potSizeId)}
								</div>{/if}
						</form>
					{:else}
						<p class="note">Nothing available for this plant just now.</p>
					{/each}
				{/if}
			</section>

			<form method="POST" action={act('send')} class="buttons" use:enhance>
				<button type="submit" class="primary" disabled={!data.lines.length}>Send My List</button>
			</form>
			{#if generalError}<p class="error-box" role="alert">{generalError}</p>{/if}
			<p class="small">
				This emails the list to you and Pamela. You can make changes later when you coordinate on the final details or
				change your mind.
			</p>
		</div>
	{/if}
</div>

<PicDialog paths={potPics} onclose={() => (potPics = [])} />

<style>
	.container {
		position: relative;
		margin: 2rem auto;
		padding: 2rem 1rem;
		max-width: 610px;
		background-color: antiquewhite;

		@media screen and (max-width: 560px) {
			margin: 1rem 0;
		}
	}

	.title {
		font-size: 1.1rem;
		font-weight: bold;
		text-align: center;
		margin-bottom: 1rem;
	}

	.content,
	.intro {
		margin: 0 auto;
		max-width: 440px;
	}

	.intro p {
		margin: 0 0 1rem;
	}

	.center,
	.result {
		text-align: center;
	}

	.pot-sizes {
		position: absolute;
		top: 0.4rem;
		right: 0.4rem;
		font-size: 0.75rem;
		font-style: italic;
	}

	.list {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.8rem;

		th,
		td {
			padding: 0.15rem 0.25rem;
			text-align: left;
			vertical-align: baseline;
		}

		thead th {
			font-size: 0.9rem;
		}

		.num,
		.qty {
			text-align: right;
		}

		.plant-name th {
			padding-top: 0.5rem;
			font-size: 0.85rem;
		}

		.item .description {
			padding-left: 0.75rem;
		}

		input[type='number'] {
			width: 3.2rem;
			margin: 0;
			padding: 0.1rem 0.2rem;
			text-align: right;
		}

		.edit {
			white-space: nowrap;

			form {
				display: inline;
			}
		}

		tfoot th {
			text-align: right;
			font-weight: normal;
			font-size: 0.85rem;
		}

		.grand-total th,
		.grand-total td {
			font-weight: bold;
		}

		.empty {
			text-align: center;
			padding: 1rem 0;
		}
	}

	button.icon {
		margin: 0 0.15rem;
		padding: 0.1rem 0.25rem;
		border: none;
		background: none;
		color: var(--main-color);

		&:not(:disabled):hover {
			background: none;
			color: var(--second-color);
		}
	}

	.note {
		color: var(--text-disabled);
		font-size: 0.75rem;
	}

	.add {
		margin: 1rem 0 0;
		padding: 0.6rem;
		border: 2px solid var(--main-color);
		border-radius: 5px;
		background-color: #eeffee;

		h3 {
			font-size: 0.9rem;
			margin-bottom: 0.8em;
		}

		select {
			min-width: 70%;
			max-width: 100%;
			padding: 0.2rem;
			font-size: 0.8rem;
		}

		.add-item {
			display: flex;
			flex-flow: row wrap;
			align-items: baseline;
			gap: 0.5rem;
			font-size: 0.8rem;
			margin: 0 0 0.5rem 0.5rem;

			.description {
				display: inline;
				flex: 0 1 12rem;
			}

			input {
				width: 3.6rem;
				margin: 0;
				padding: 0.1rem 0.2rem;
				text-align: right;
			}

			.num {
				flex: 0 0 3rem;
				text-align: right;
			}

			.error {
				flex-basis: 100%;
			}
		}
	}

	.buttons {
		margin: 1.5rem 0 0.5rem;
		text-align: center;
	}

	.small {
		font-size: 0.85rem;
	}

	.error {
		color: var(--error-primary);
		font-size: 0.8rem;
	}

	.error-box {
		margin: 0.5rem 0;
		padding: 0.5rem;
		border: 1px solid var(--error-primary);
		background-color: var(--error-secondary);
	}
</style>
