<script lang="ts">
	// Upload one JPEG: drop a file on the box, or click it to choose one. The form posts to
	// `action` with fields `type` and `file`. Without JavaScript it is a plain file input + button.
	import { enhance } from '$app/forms';

	let { action, type, label }: { action: string; type: 'sm' | 'lg'; label: string } = $props();

	let form: HTMLFormElement | undefined = $state();
	let input: HTMLInputElement | undefined = $state();
	let over = $state(false);
	let busy = $state(false);

	function send(files: FileList | null | undefined) {
		if (!files?.length || !input || !form) return;
		const f = files[0];
		if (!/\.jpe?g$/i.test(f.name) && f.type !== 'image/jpeg') {
			alert("Can only take 'jpg' or 'jpeg' files.");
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
		return async ({ update }) => {
			await update();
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
