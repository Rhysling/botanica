<script lang="ts">
	import CalendarEvent from '#lib/components/CalendarEvent.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div>
	{#each data.events as event (event.itemId)}
		<CalendarEvent {event} />
	{:else}
		<div class="no-listings">
			<div class="no-listings-title">No listings.</div>
			<div class="no-listings-subtitle">Please check back as plant sale season approaches.</div>
		</div>
	{/each}
</div>

<style>
	.no-listings {
		width: 100%;
		padding: 5rem 0;
		text-align: center;
		font-weight: bold;
	}

	.no-listings-title {
		font-size: 2.5rem;
	}

	.no-listings-subtitle {
		font-size: 1.25rem;
		margin: 1rem 0 0;
	}
</style>
