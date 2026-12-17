<script lang="ts">
	import CalendarEvent from '#lib/components/CalendarEvent.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const fp = $derived(data.featured);
</script>

{#snippet analog()}
	<img src="/assets/img/analog-header.png" alt="Analog Magazine" />
	<p class="ask">Read My Story</p>
	<p class="title">The Enigma of the Lost Ones</p>
	<p class="author">by Pamela Harlow</p>
	<p class="issue">Jan/Feb 2027 Issue</p>
	<p class="available">available December 2026</p>
{/snippet}

<h1 class="visually-hidden">Botanica, a specialty nursery</h1>

<div class="content">
	<div class="left">
		<div class="card-announcement">
			<p class="title">Plants are Available All Year</p>
			<p class="txt">See something you like? Email for details.</p>
			<p class="txt">Pickup in the Wallingford neighborhood of Seattle.</p>
			<p class="title">Or pick up at a Plant Sale</p>
			<p class="txt">Let me know ahead of time, and I can bring the plants you want – no obligation.</p>
			<p class="txt">
				<a href="mailto:pamela@polson.com?subject=Botanica Inquiry">pamela@polson.com</a>
			</p>
		</div>
		{#if data.announcement === 'none'}
			<div class="card-oldfriend">
				<img src="/assets/img/bench-350x230.jpg" alt="Hello, old friend" />
			</div>
		{:else}
			<div class="card-analog">
				{@render analog()}
			</div>
		{/if}
	</div>

	<div class="right">
		{#if data.storeEnabled}
			<div class="card-shop">
				<div class="t1">Shop Online!</div>
				<div class="t2">
					<strong>Botanica Plants</strong> are now available for pickup in the Wallingford neighborhood (Seattle,
					WA).
				</div>
				<div>
					Create your &quot;shopping list&quot; here. We will prepare your order, coordinate with you on any
					changes or adjustments, and let you know when it is ready for pickup.
				</div>
				<a href="/shopping-list">Start your plant shopping list...</a>
			</div>
		{/if}

		<div class="card-plants">
			{#if fp}
				<h2 class="card-title">Featured Plant</h2>
				<div class="plant">
					<img src={fp.smallPic} alt="{fp.genus} {fp.species}" width="150" height="150" />
					<div class="info">
						<div class="t1">{fp.genus}{fp.species ? ' ' + fp.species : ''}</div>
						{#if fp.family}<div class="t2">{fp.family}</div>{/if}
						<div>
							{fp.description}
							<span class="plant-habit">{fp.plantSize || ''} {fp.plantType || ''} {fp.plantZone || ''}</span>
						</div>
						<a href="/plants/{fp.slug}">Permalink</a>
						<a href="/plants">See List of Available Plants</a>
					</div>
				</div>
			{:else}
				<h2 class="card-title">No Featured Plant</h2>
			{/if}
		</div>

		<div class="card-calendar">
			<h2 class="title">Next Plant Sale</h2>
			{#if data.nextSale}
				<CalendarEvent event={data.nextSale} compact />
				<a href="/calendar">See Calendar of Upcoming Plant Sales</a>
			{:else}
				<div class="title">No Events Posted</div>
				<div>Please check back as {data.nextYear} plant sale season approaches.</div>
				<div>&nbsp;</div>
			{/if}
		</div>

		{#if data.announcement !== 'none'}
			<div class="card-analog-right" style:order={data.announcement === 'second' ? 3 : 1}>
				{@render analog()}
			</div>
		{/if}
	</div>
</div>

<style>
	.content {
		display: flex;
		margin-top: 2px;
		font-size: 0.9rem;
	}

	.left,
	.right {
		display: flex;
		flex-flow: column nowrap;
	}

	.left {
		flex: 1 1 40%;

		& > div {
			margin: 0 2px 2px 0;
			padding: 0;
		}
	}

	.right {
		flex: 1 1 60%;

		& > div {
			margin: 0 0 2px 2px;
			padding: 0.3rem;
		}
	}

	.title {
		font-size: inherit;
		font-weight: bold;
		color: var(--main-color);
		text-align: center;
		text-wrap: balance;
		margin: 0.8rem 0.5rem 0.5rem;
	}

	.txt {
		margin: 0.5rem 1rem;
	}

	.card-announcement {
		background-color: #f6deff;
		flex: 1 1 auto;
	}

	.card-oldfriend {
		flex: 0 1 auto;

		img {
			display: block;
			max-width: 100%;
			height: auto;
			margin: 0 auto;
		}
	}

	.card-analog,
	.card-analog-right {
		img {
			display: block;
			max-width: min(100%, 350px);
			height: auto;
			margin: 0 auto;
		}

		p {
			margin: 0.2rem 0 0;
			text-align: center;
			text-wrap: balance;

			&.ask {
				font-weight: bold;
			}
			&.title {
				font-size: 1.1rem;
			}
			&.author {
				font-style: italic;
			}
		}
	}

	.card-shop {
		flex: 0 0 auto;
		border: 1px solid black;

		div {
			margin-bottom: 0.5rem;
		}

		.t1 {
			font-size: 1.1rem;
			font-weight: bold;
			text-align: center;
			width: 100%;
			margin: 0.5rem 0;
		}

		.t2 {
			color: var(--second-color);
		}

		a {
			display: block;
		}
	}

	.card-plants {
		flex: 1 0 auto;
		border: 1px solid black;
		padding: 0 !important;

		div {
			margin-bottom: 0.5rem;
		}

		img {
			display: block;
			margin: 0 0.3rem 0.3rem;
			max-width: 150px;
			height: auto;
		}

		.card-title {
			font-size: 1rem;
			font-weight: bold;
			text-align: center;
			padding: 0.25rem;
			margin-bottom: 0.5rem;
			background-color: var(--beige-lighter);
		}

		.plant {
			margin-top: 0.5rem;
			display: flex;
			align-items: flex-start;
		}

		.t1 {
			font-size: 1rem;
			font-weight: bold;
			margin-bottom: 0;
		}

		.t2 {
			font-size: 0.9rem;
			font-style: italic;
		}

		.plant-habit {
			color: var(--detail-color);
		}

		a {
			display: block;
			margin-bottom: 0.5rem;
		}
	}

	.card-calendar {
		flex: 0 0 auto;
		border: 1px solid black;
		padding: 0.4rem;
		order: 2;

		> a {
			display: block;
		}

		.title {
			font-size: 1.1rem;
			width: 100%;
			margin: 0.5rem 0;
		}
	}

	.card-analog-right {
		display: none;
	}

	@media screen and (max-width: 560px) {
		.content {
			display: block;

			.left {
				display: none;
			}

			.right {
				& > div {
					margin: 0.2rem 0;
					padding: 0.5rem;
				}
			}
		}

		.card-plants {
			.plant {
				display: block;
			}

			img {
				margin: 0 auto 0.3rem;
			}

			.info {
				margin: 0 0.5rem 0.3rem;
			}
		}

		.card-analog-right {
			display: block;
			border: 1px solid black;
			padding: 0.4rem;
		}
	}
</style>
