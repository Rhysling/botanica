<script lang="ts">
	import { version } from '$app/env';

	let { isHome }: { isHome: boolean } = $props();

	const yr = new Date().getFullYear() - 2000;
</script>

<footer>
	<div class="f1">
		{#if isHome}
			Remember, plant selections change throughout the season!
		{:else}
			<hr />
		{/if}
	</div>
	<div class="f2">
		<a href="#top">Top</a>
		| &copy;2001-{yr} Pamela Harlow
		<div class="version">{version.slice(2)}</div>
	</div>
	<br />
</footer>

<style>
	.f1 {
		font-family: var(--title-font);
		font-weight: bold;
		font-size: 1rem;
		text-align: center;
		width: 100%;
		margin-top: 1rem;
		text-wrap: balance;

		hr {
			width: 100%;
		}
	}

	.f2 {
		position: relative;
		font-size: 0.75rem;
		text-align: center;
		width: 100%;
		margin-top: 0.5rem;
	}

	.version {
		position: absolute;
		bottom: 0;
		right: 0;
		font-size: 0.6rem;
	}
</style>
