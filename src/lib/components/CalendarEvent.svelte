<script lang="ts">
	import type { CalendarItem } from '#lib/types.ts';

	let { event, compact = false }: { event: CalendarItem; compact?: boolean } = $props();
</script>

{#if event.isSpecial}
	<div class="special-title">* * * Special Sale * * *</div>
{/if}
<div class="item" class:is-special={event.isSpecial} class:compact>
	<div class="dates">
		<div class="date">{event.beginDateFormatted}</div>
		{#if event.endDate}
			<div class="date-sep">through</div>
			<div class="date">{event.endDateFormatted}</div>
		{/if}
		<div class="time">{event.eventTime}</div>
	</div>
	<div class="details">
		<div class="title">{event.title}</div>
		<!-- Sanitized on the server (cleanHtml). -->
		<div class="description">{@html event.descriptionHtml}</div>
		<div class="location">{event.location}</div>
	</div>
</div>

<style>
	.item {
		display: flex;
		margin: 0.4rem 3vw 0;
		border: 1px solid black;

		@media screen and (max-width: 560px) {
			margin: 0.4rem 0 0;
		}
	}

	.dates {
		flex: 0 1 40%;
		padding: 0.4rem;

		> div {
			margin-top: 0.2rem;
		}
	}

	.date {
		font-size: 0.9rem;
	}

	.date-sep {
		font-size: 0.8rem;
		padding-left: 2rem;
		color: oklch(from var(--text-color) calc(l * 1.05) c h);
	}

	.time {
		font-size: 0.8rem;
	}

	.details {
		flex: 0 1 60%;
		padding: 0.4rem 0.4rem 0.4rem 0;

		> div {
			margin-top: 0.2rem;
		}
	}

	.title {
		font-weight: bold;
	}

	.description {
		font-size: 0.9rem;
	}

	.location {
		font-size: 0.85rem;
		color: var(--detail-color);
	}

	.special-title {
		font-weight: bold;
		font-style: italic;
		width: 100%;
		text-align: center;
		margin-top: 0.6rem;
		color: var(--main-color);
	}

	.is-special {
		background-color: #eeffee;
	}

	/* Home page card: stacked, centred dates, no border. */
	.compact {
		display: block;
		margin: 0;
		border: none;

		.dates {
			text-align: center;
			padding: 0;
		}

		.date-sep {
			padding-left: 0;
		}

		.details {
			padding: 0;
		}

		.title {
			font-size: 1.1rem;
			text-align: center;
			margin: 0.5rem 0;
		}

		.description,
		.location {
			margin-bottom: 0.4rem;
		}
	}
</style>
