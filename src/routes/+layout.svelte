<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import Header from '#lib/components/Header.svelte';
	import Headroom from '#lib/components/Headroom.svelte';
	import Nav from '#lib/components/Nav.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Pages return `title` (shown under the logo) and optionally `docTitle` and `description`.
	type PageMeta = { title?: string; docTitle?: string; description?: string; canonical?: string };
	const meta = $derived(page.data as PageMeta);

	const isHome = $derived(page.url.pathname === '/');
	const heading = $derived(meta.title ?? (page.error ? 'Not Found' : ''));
	const docTitle = $derived(meta.docTitle ?? (heading ? `Botanica - ${heading}` : 'Botanica'));
</script>

<svelte:head>
	<title>{docTitle}</title>
	{#if meta.description}
		<meta name="description" content={meta.description} />
	{/if}
	{#if meta.canonical && !page.error}
		<link rel="canonical" href={meta.canonical} />
	{/if}
</svelte:head>

<main id="top">
	<Header {isHome} {heading} />
	<Headroom offset={110}>
		<Nav />
	</Headroom>
	{@render children()}
	<Footer {isHome} />
</main>

<style>
	main {
		background-color: #fff;
		padding: 1em;
		max-width: 800px;
		margin: 0 auto;
	}
</style>
