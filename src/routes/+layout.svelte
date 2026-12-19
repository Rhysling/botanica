<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import Header from '#lib/components/Header.svelte';
	import UserBar from '#lib/components/UserBar.svelte';
	import Headroom from '#lib/components/Headroom.svelte';
	import Nav from '#lib/components/Nav.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// Pages return `title` (shown under the logo) and optionally `docTitle` and `description`.
	// `noindex: true` keeps a page out of search results (admin pages, previews).
	type PageMeta = { title?: string; docTitle?: string; description?: string; canonical?: string; noindex?: boolean };
	const meta = $derived(page.data as PageMeta);

	const isHome = $derived(page.url.pathname === '/');
	const heading = $derived(meta.title ?? (page.error ? (page.status === 404 ? 'Not Found' : 'Error') : ''));
	const docTitle = $derived(meta.docTitle ?? (heading ? `Botanica - ${heading}` : 'Botanica'));
</script>

<svelte:head>
	<title>{docTitle}</title>
	<meta
		name="robots"
		content={meta.noindex || page.error ? 'noindex, nofollow, noai, noimageai' : 'index, follow, noai, noimageai'}
	/>
	{#if meta.description}
		<meta name="description" content={meta.description} />
	{/if}
	{#if meta.canonical && !page.error}
		<link rel="canonical" href={meta.canonical} />
	{/if}
</svelte:head>

<main id="top">
	<Header {isHome} {heading} />
	<UserBar user={data.user} storeEnabled={data.storeEnabled} listCount={data.listCount} />
	<Headroom offset={110}>
		<Nav isAdmin={data.user?.isAdmin ?? false} />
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
