<script lang="ts">
	// Full-screen viewer for a plant's large pictures. Native <dialog>: Escape closes it.
	let { paths = [], onclose }: { paths: string[]; onclose: () => void } = $props();

	let dialog: HTMLDialogElement | undefined = $state();
	let ix = $state(0);

	const hasMultiple = $derived(paths.length > 1);

	$effect(() => {
		if (!dialog) return;
		if (paths.length) {
			ix = 0;
			if (!dialog.open) dialog.showModal();
		} else if (dialog.open) {
			dialog.close();
		}
	});

	function step(n: number) {
		ix = (ix + n + paths.length) % paths.length;
	}

	function onkeydown(e: KeyboardEvent) {
		if (!hasMultiple) return;
		if (e.key === 'ArrowRight') step(1);
		else if (e.key === 'ArrowLeft') step(-1);
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialog}
	aria-label="Plant pictures"
	{onclose}
	{onkeydown}
	onclick={(e) => {
		// A click on the backdrop (the dialog itself, not its contents) closes it.
		if (e.target === dialog) dialog.close();
	}}
>
	<button type="button" class="close" title="Close" onclick={() => dialog?.close()}>
		<i class="fas fa-times" aria-hidden="true"></i><span class="visually-hidden">Close</span>
	</button>
	{#if paths.length}
		{#if hasMultiple}
			<button type="button" class="arrow left" title="Previous" onclick={() => step(-1)}>
				<i class="fas fa-angle-left" aria-hidden="true"></i><span class="visually-hidden">Previous</span>
			</button>
		{/if}
		<img src={paths[ix]} alt="Botanica plant, picture {ix + 1} of {paths.length}" />
		{#if hasMultiple}
			<button type="button" class="arrow right" title="Next" onclick={() => step(1)}>
				<i class="fas fa-angle-right" aria-hidden="true"></i><span class="visually-hidden">Next</span>
			</button>
		{/if}
	{/if}
</dialog>

<style>
	dialog {
		width: 100vw;
		height: 100vh;
		max-width: none;
		max-height: none;
		border: none;
		background: transparent;
		overflow: hidden;

		&::backdrop {
			background-color: rgba(0, 0, 0, 0.6);
		}
	}

	img {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		max-width: 95vw;
		max-height: 90vh;
	}

	button {
		position: absolute;
		z-index: 2;
		margin: 0;
		padding: 0;
		border: none;
		background: none;
		color: rgba(255, 255, 255, 0.7);
		line-height: 1;

		&:not(:disabled):hover {
			background: none;
			color: rgba(255, 255, 255, 1);
		}
	}

	.close {
		top: 2rem;
		right: 2rem;
		font-size: 3rem;
	}

	.arrow {
		top: 50%;
		transform: translateY(-50%);
		font-size: 5rem;

		&.left {
			left: 2rem;
		}

		&.right {
			right: 2rem;
		}
	}
</style>
