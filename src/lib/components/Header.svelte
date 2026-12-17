<script lang="ts">
	let { isHome, heading }: { isHome: boolean; heading: string } = $props();
</script>

<header class="page-head" class:subpage={!isHome}>
	<a href="/">
		<img class="logo" src="/assets/img/botanica-logo-512x512.png" alt="Botanica home" />
	</a>
	<div class="page-title">
		<div class="botanica">Botanica</div>
		{#if !isHome}
			<h1 class="page-name">{heading}</h1>
		{/if}
	</div>
	<img class="logo" src="/assets/img/botanica-logo-512x512.png" alt="" />
</header>

{#if isHome}
	<div class="subtitle">
		A specialty nursery featuring rare, choice, and unusual perennials...<br />
		as well as many old favorites.
	</div>
{/if}

<style>
	.page-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.logo {
		display: block;
		width: clamp(50px, 22px + 11vw, 110px);
		height: auto;
		filter: drop-shadow(1px 1px 1px #333);
	}

	.page-title {
		font-family: var(--title-font);
		filter: drop-shadow(1px 1px 1px #333);

		.botanica {
			font-size: clamp(30px, 11vw - 3px, 85px);
			text-transform: uppercase;
			text-align: center;
			color: var(--second-color);
		}

		.page-name {
			font-weight: normal;
			text-align: center;
			margin-top: -5px;
		}
	}

	.subpage {
		margin-bottom: 0.3rem;

		.logo {
			width: clamp(40px, 10px + 11vw, 85px);
		}

		.botanica {
			font-size: 30px;
		}

		.page-name {
			font-size: clamp(30px, 13vw - 50px, 45px);
			color: oklch(from var(--main-color) calc(l * 0.95) c h);
		}
	}

	.subtitle {
		font-weight: bold;
		font-style: italic;
		font-size: 0.75rem;
		width: 100%;
		text-align: center;
		text-wrap: balance;
		margin-bottom: 0.5rem;
	}

	@media screen and (max-width: 560px) {
		.page-head {
			display: block;
		}

		.logo {
			display: none;
		}
	}
</style>
