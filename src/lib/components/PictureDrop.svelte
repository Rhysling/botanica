<script lang="ts">
	// Upload one JPEG: drop a file on the box, or click it to choose one. The form posts to
	// `action` with fields `type` and `file`. Without JavaScript it is a plain file input + button.
	import { enhance } from '$app/forms';

	// `maxMb`: the largest file the server takes; bigger ones are refused here, before uploading.
	let { action, type, label, maxMb }: { action: string; type: 'sm' | 'lg'; label: string; maxMb: number } = $props();

	let form: HTMLFormElement | undefined = $state();
	let input: HTMLInputElement | undefined = $state();
	let over = $state(false);
	let busy = $state(false);

	const tooBig = $derived(`That file is too big (most is ${maxMb} MB).`);

	function send(files: FileList | null | undefined) {
		if (!files?.length || !input || !form) return;
		const f = files[0];
		if (!/\.jpe?g$/i.test(f.name) && f.type !== 'image/jpeg') {
			alert("Can only take 'jpg' or 'jpeg' files.");
			input.value = '';
			return;
		}
		if (f.size > maxMb * 1024 * 1024) {
			alert(tooBig);
			input.value = '';
			return;
		}
		if (input.files !== files) {
			const dt = new DataTransfer();
			dt.items.add(f);
			input.files = dt.files;
		}
		form.requestSubmit();
	}
</script>

<form
	bind:this={form}
	method="POST"
	{action}
	enctype="multipart/form-data"
	class="drop"
	class:over
	class:busy
	use:enhance={() => {
		busy = true;
		return async ({ result, update }) => {
			// The server's body limit (BODY_SIZE_LIMIT) answers 413 before the action runs: say so
			// here rather than leave the page for the error page.
			if (result.type === 'error' && result.status === 413) {
				alert(tooBig);
				if (input) input.value = '';
			} else {
				await update();
			}
			busy = false;
		};
	}}
	ondragover={(e) => {
		e.preventDefault();
		over = true;
	}}
	ondragleave={() => (over = false)}
	ondrop={(e) => {
		e.preventDefault();
		over = false;
		send(e.dataTransfer?.files);
	}}
>
	<input type="hidden" name="type" value={type} />
	<label>
		<span class="text">{busy ? 'Uploading…' : label}</span>
		<input
			bind:this={input}
			type="file"
			name="file"
			accept=".jpg,.jpeg,image/jpeg"
			required
			disabled={busy}
			onchange={(e) => send(e.currentTarget.files)}
		/>
	</label>
	<noscript><button type="submit">Upload</button></noscript>
</form>

<style>
	.drop {
		display: flex;
		flex-direction: column;
		justify-content: center;
		width: 150px;
		min-height: 150px;
		padding: 0.5rem;
		border: 2px dashed #999;
		border-radius: 5px;
		background-color: #fafafa;
		font-size: 0.8rem;
		text-align: center;

		&.over {
			border-color: var(--second-color);
			background-color: #eef;
		}

		&.busy {
			opacity: 0.6;
		}
	}

	label {
		cursor: pointer;
	}

	/* The input covers the label text area but is invisible; clicking anywhere opens the chooser. */
	input[type='file'] {
		display: block;
		width: 100%;
		margin: 0.5rem 0 0;
		padding: 0;
		border: none;
		font-size: 0.7rem;
	}
</style>
