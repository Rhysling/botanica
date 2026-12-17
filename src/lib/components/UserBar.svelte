<script lang="ts">
	import { page } from '$app/state';

	type BarUser = { fullName: string; email: string; isAdmin: boolean } | null;
	let { user }: { user: BarUser } = $props();

	// Return here after signing in (but not to the sign-in pages themselves).
	const next = $derived(page.url.pathname.startsWith('/signin') ? '' : page.url.pathname + page.url.search);
</script>

<div class="user-bar">
	<div>
		<!-- Shopping-list summary goes here when the store is enabled (phase 5). -->
	</div>
	<div>
		{#if user}
			{user.fullName || user.email}
			<form method="POST" action="/signout">
				<button type="submit" class="link">Sign out</button>
			</form>
		{:else}
			<a href="/signin{next ? `?next=${encodeURIComponent(next)}` : ''}">Sign in</a>
		{/if}
	</div>
</div>

<style>
	.user-bar {
		margin: 0;
		padding: 0.25rem 1rem;
		color: var(--second-color);
		font-size: 0.75rem;
		background-color: var(--beige-lighter);
		display: flex;
		flex-flow: row nowrap;
		justify-content: space-between;

		@media screen and (max-width: 560px) {
			padding: 0.25rem 0.5rem;
		}
	}

	form {
		display: inline;
		margin-left: 0.4em;
	}
</style>
