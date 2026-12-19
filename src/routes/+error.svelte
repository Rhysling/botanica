<script lang="ts">
	import { page } from '$app/state';
</script>

<div class="notice">
	{#if page.status === 404}
		{page.error?.message === 'Plant not found.' ? 'Plant not found.' : 'Page not found.'}
	{:else if page.status === 413}
		That upload is too big.
	{:else}
		Something went wrong.
	{/if}
</div>
<p class="back"><a href="/plants">See the list of plants</a> or go to the <a href="/">home page</a>.</p>

<style>
	.notice {
		width: 100%;
		text-align: center;
		font-size: 3rem;
		font-weight: bold;
		margin: 5rem 0 2rem;
		text-wrap: balance;
	}

	.back {
		text-align: center;
		margin-bottom: 3rem;
	}
</style>
