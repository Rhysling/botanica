<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<div class="box">
	{#if !data.valid}
		<p>This link has expired or was already used.</p>
		<p><a href="/signin/forgot">Ask for a new link</a></p>
	{:else}
		<p class="title">Set your password</p>
		<p class="note">{data.email}</p>
		<form method="POST" use:enhance>
			<input type="hidden" name="token" value={data.token} />
			<input type="text" name="username" autocomplete="username" value={data.email} hidden />
			<label for="pw">New password (at least 10 characters)</label>
			<!-- svelte-ignore a11y_autofocus -->
			<input id="pw" name="pw" type="password" autocomplete="new-password" minlength="10" required autofocus />
			<label for="pw2">Repeat it</label>
			<input id="pw2" name="pw2" type="password" autocomplete="new-password" minlength="10" required />
			<button type="submit" class="primary">Save password</button>
			{#if form?.error}<div class="error" role="alert">{form.error}</div>{/if}
		</form>
	{/if}
</div>

<style>
	.box {
		max-width: 22rem;
		margin: 2rem auto 3rem;
		padding: 1.5rem;
		background-color: var(--beige-lighter);
		border-radius: 5px;

		p + p {
			margin-top: 0.75rem;
		}
	}

	.title {
		font-weight: bold;
		text-align: center;
	}

	.note {
		font-size: 0.85rem;
		text-align: center;
		margin-bottom: 1rem;
	}

	label {
		font-size: 0.85rem;
	}

	input {
		display: block;
		width: 100%;
	}

	.error {
		color: var(--error-primary);
		margin-top: 0.75rem;
		font-size: 0.9rem;
	}
</style>
