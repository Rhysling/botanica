<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** Link that sorts by a column; the current column toggles direction. */
	const sortHref = (col: string) => {
		const sp = new URLSearchParams();
		if (data.text) sp.set('q', data.text);
		if (col !== 'userId') sp.set('sort', col);
		if (col === data.sort && !data.desc) sp.set('desc', '1');
		const s = sp.toString();
		return '/admin/users' + (s ? '?' + s : '');
	};

	const columns: [string, string][] = [
		['userId', 'Id'],
		['email', 'Email'],
		['fullName', 'Full Name'],
		['createdDate', 'Created'],
		['lastLoginDate', 'Last Login']
	];
	const counts: [string, string][] = [
		['countAll', 'All'],
		['countPending', 'Pend'],
		['countClosed', 'Closed']
	];
	const ariaSort = (col: string) => (col === data.sort ? (data.desc ? 'descending' : 'ascending') : undefined);
</script>

{#snippet sortLink(col: string, label: string)}
	<a href={sortHref(col)} data-sveltekit-reset="false">
		{label}{#if col === data.sort}<span aria-hidden="true">{data.desc ? ' ▼' : ' ▲'}</span>{/if}
	</a>
{/snippet}

<div class="admin-bar">
	<form method="GET" action="/admin/users">
		{#if data.sort !== 'userId'}<input type="hidden" name="sort" value={data.sort} />{/if}
		{#if data.desc}<input type="hidden" name="desc" value="1" />{/if}
		<label for="q">Filter:</label>
		<input id="q" type="search" name="q" value={data.text} placeholder="Email or name" size="16" />
		<span><button type="submit" class="link">Go</button>&nbsp;-&nbsp;<a href="/admin/users">Cancel</a></span>
	</form>
	<div class="pager">{data.users.length} user{data.users.length === 1 ? '' : 's'}</div>
</div>

<table class="admin-table">
	<thead>
		<tr>
			{#each columns as [col, label] (col)}
				<th scope="col" aria-sort={ariaSort(col)}>{@render sortLink(col, label)}</th>
			{/each}
			<th scope="col" class="num">
				{#each counts as [col, label], i (col)}{#if i}&nbsp;/
					{/if}{@render sortLink(col, label)}{/each}
			</th>
		</tr>
	</thead>
	<tbody>
		{#each data.users as a (a.userId)}
			<tr class:is-admin={a.isAdmin}>
				<td class="num">{a.userId}</td>
				<td>
					{a.email}
					{#if a.isAdmin}<span class="tag" title="Admin">admin</span>{/if}
					{#if a.hasPassword}<span class="tag" title="Has a password">pw</span>{/if}
				</td>
				<td>{a.fullName || 'none'}</td>
				<td class="date">{a.createdFormatted}</td>
				<td class="date">{a.lastLoginFormatted}</td>
				<td class="num">{a.countAll} / {a.countPending} / {a.countClosed}</td>
			</tr>
		{:else}
			<tr><td colspan="6" class="empty">No users match.</td></tr>
		{/each}
	</tbody>
</table>

<style>
	.date {
		white-space: nowrap;
	}

	.is-admin {
		background-color: rgb(247, 255, 247);
	}

	.tag {
		font-size: 0.7rem;
		margin-left: 0.25rem;
		padding: 0 0.25rem;
		border: 1px solid var(--main-color);
		border-radius: 3px;
		color: var(--main-color);
	}

	.empty {
		text-align: center;
	}
</style>
