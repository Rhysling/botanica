<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let email = $state('');
	let showName = $state(false);
	let busy = $state(false);

	$effect.pre(() => {
		if (form?.email) email = form.email;
		if (form?.fullName) showName = true;
	});

	// Staff addresses need a password; show the field as soon as one is typed.
	const isStaff = $derived(/@([a-z0-9-]+\.)*polson\.com$/i.test(email.trim()));
	const showPw = $derived(isStaff || !!form?.needPassword);
</script>

<div class="signin">
	<p class="title">Provide your email address to register.</p>
	<p class="subtitle">We almost never email.</p>

	<form
		method="POST"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update({ reset: false });
				busy = false;
			};
		}}
	>
		<input type="hidden" name="next" value={data.next} />

		<label class="visually-hidden" for="login-email">Email</label>
		<!-- svelte-ignore a11y_autofocus -->
		<input
			id="login-email"
			name="email"
			type="email"
			autocomplete="email"
			placeholder="Email"
			required
			autofocus
			bind:value={email}
		/>

		{#if showName}
			<label class="visually-hidden" for="login-name">Your name</label>
			<input
				id="login-name"
				name="fullName"
				type="text"
				autocomplete="name"
				placeholder="Your Name"
				value={form?.fullName ?? ''}
			/>
		{:else}
			<button type="button" class="link" onclick={() => (showName = true)}>Optional: Include your name</button>
		{/if}

		{#if showPw}
			<label class="visually-hidden" for="login-pw">Password</label>
			<input id="login-pw" name="pw" type="password" autocomplete="current-password" placeholder="Password" />
		{/if}

		<div class="buttons">
			<button type="submit" class="primary" disabled={busy}>Go</button>
			<a href={data.next || '/'}>Cancel</a>
		</div>

		{#if form?.error}<div class="error" role="alert">{form.error}</div>{/if}
	</form>

	{#if showPw}
		<p class="reset"><a href="/signin/forgot?email={encodeURIComponent(email)}">Set or reset password</a></p>
	{/if}
</div>

<style>
	.signin {
		max-width: 22rem;
		margin: 2rem auto 3rem;
		padding: 1.5rem;
		background-color: var(--beige-lighter);
		border-radius: 5px;
	}

	.title {
		font-weight: bold;
		text-align: center;
	}

	.subtitle {
		font-size: 0.85rem;
		font-style: italic;
		text-align: center;
		margin-bottom: 1rem;
	}

	input {
		display: block;
		width: 100%;
	}

	.buttons {
		display: flex;
		align-items: baseline;
		gap: 1rem;
		margin-top: 0.5rem;

		button {
			min-width: 6rem;
		}
	}

	button.link {
		margin: 0 0 0.5em;
		padding: 0;
		border: none;
		background: none;
		color: var(--link-color);
		font-size: 0.85rem;

		&:not(:disabled):hover {
			background: none;
			color: var(--link-hover);
			text-decoration: underline;
		}
	}

	.error {
		color: var(--error-primary);
		margin-top: 0.75rem;
		font-size: 0.9rem;
	}

	.reset {
		margin-top: 1rem;
		font-size: 0.85rem;
	}
</style>
