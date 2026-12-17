<script lang="ts">
	// Modal editor for the admin pages. It is shown while its page's URL asks for it (e.g. ?edit=12);
	// closing it (Escape, Cancel, the X) goes to `closeHref`, which drops that parameter.
	import { goto } from '$app/navigation';
	import { onMount, type Snippet } from 'svelte';

	let { title, closeHref, children }: { title: string; closeHref: string; children: Snippet } = $props();

	let dialog: HTMLDialogElement | undefined = $state();
	let mounted = false;

	onMount(() => {
		mounted = true;
		dialog?.showModal();
		return () => {
			// Leaving the page (e.g. after a save redirects) must not navigate again.
			mounted = false;
		};
	});

	function onclose() {
		if (mounted) goto(closeHref, { reset: false });
	}
</script>

<dialog bind:this={dialog} class="admin-editor" aria-label={title} data-sveltekit-reset="false" {onclose}>
	<button type="button" class="close" title="Close" onclick={() => dialog?.close()}>
		<i class="fas fa-times" aria-hidden="true"></i><span class="visually-hidden">Close</span>
	</button>
	<h2>{title}</h2>
	{@render children()}
</dialog>

<style>
	dialog {
		width: min(36rem, 95vw);
		max-height: 92vh;
		margin: auto;
		padding: 2rem;
		border: 1px solid #999;
		background-color: antiquewhite;

		&::backdrop {
			background-color: rgba(0, 0, 0, 0.5);
		}
	}

	h2 {
		font-size: 1.1rem;
		text-align: center;
		margin: 0 0 1rem;
	}

	.close {
		position: absolute;
		top: 0.5rem;
		right: 0.5rem;
		margin: 0;
		padding: 0.2rem 0.4rem;
		border: none;
		background: none;
		font-size: 1.2rem;

		&:not(:disabled):hover {
			background: none;
			color: var(--second-color);
		}
	}
</style>
