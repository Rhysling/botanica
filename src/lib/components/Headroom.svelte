<script lang="ts">
	// Sticky bar that slides away when scrolling down and returns when scrolling up.
	import type { Snippet } from 'svelte';

	let { offset = 0, children }: { offset?: number; children: Snippet } = $props();

	let y = $state(0);
	let lastY = 0;
	let pinned = $state(true);

	$effect(() => {
		const delta = y - lastY;
		lastY = y;
		if (y < offset) pinned = true;
		else if (delta > 0) pinned = false;
		else if (delta < 0) pinned = true;
	});
</script>

<svelte:window bind:scrollY={y} />

<div class="headroom" class:unpin={!pinned}>
	{@render children()}
</div>

<style>
	.headroom {
		position: sticky;
		top: 0;
		width: 100%;
		z-index: 10;
		transition: transform 300ms linear;
	}

	.unpin {
		transform: translateY(-100%);
	}

	@media (prefers-reduced-motion: reduce) {
		.headroom {
			transition: none;
		}
	}
</style>
