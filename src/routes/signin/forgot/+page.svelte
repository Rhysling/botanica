<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<div class="box">
	{#if form?.sent}
		<p>
			If <strong>{form.email}</strong> is a staff account, a link to set the password is on its way. It works for one hour.
		</p>
		<p><a href="/signin">Back to sign in</a></p>
	{:else}
		<p class="title">Set or reset your password</p>
		<p class="note">For staff accounts. We'll email you a link.</p>
		<form method="POST" use:enhance>
			<label class="visually-hidden" for="email">Email</label>
			<input
				id="email"
				name="email"
				type="email"
				autocomplete="email"
				placeholder="Email"
				required
				value={form?.email ?? data.email}
			/>
			<button type="submit" class="primary">Send link</button>
			<a href="/signin">Cancel</a>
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

	input {
		display: block;
		width: 100%;
	}

	button {
		min-width: 6rem;
		margin-right: 1rem;
	}

	.error {
		color: var(--error-primary);
		margin-top: 0.75rem;
		font-size: 0.9rem;
	}
</style>
