<script lang="ts">
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';

	type NavItem = { label: string; href: string };
	type NavGroup = { label: string; children: NavItem[] };

	let { isAdmin = false }: { isAdmin?: boolean } = $props();

	const publicItems: (NavItem | NavGroup)[] = [
		{ label: 'Home', href: '/' },
		{ label: 'Plants', href: '/plants' },
		{ label: 'Calendar', href: '/calendar' },
		{
			label: 'More',
			children: [
				{ label: 'Links', href: '/links' },
				{ label: 'About', href: '/about' },
				{ label: 'Contact', href: '/contact' }
			]
		}
	];

	const adminGroup: NavGroup = {
		label: 'Admin',
		children: [
			{ label: 'Plant Admin', href: '/admin/plants' },
			{ label: 'Availability', href: '/admin/availability' },
			{ label: 'Calendar Admin', href: '/admin/calendar' },
			{ label: 'Links Admin', href: '/admin/links' },
			{ label: 'Shopping Lists', href: '/admin/shopping-lists' },
			{ label: 'Users', href: '/admin/users' },
			{ label: 'Color Cards', href: '/admin/color-cards' },
			{ label: 'Pic Audit', href: '/admin/pic-audit' }
		]
	};

	const items = $derived(isAdmin ? [...publicItems, adminGroup] : publicItems);

	let menuOpen = $state(false); // mobile menu
	let openGroup = $state(''); // expanded dropdown

	const isSelected = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname === href || page.url.pathname.startsWith(href + '/');

	afterNavigate(() => {
		menuOpen = false;
		openGroup = '';
	});

	function closeAll() {
		menuOpen = false;
		openGroup = '';
	}
</script>

<svelte:document onclick={closeAll} onkeydown={(e) => e.key === 'Escape' && closeAll()} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="nav-vertical" class:open={menuOpen} onclick={(e) => e.stopPropagation()}>
	<button
		type="button"
		class="nav-toggle"
		aria-expanded={menuOpen}
		aria-controls="site-nav"
		onclick={() => {
			menuOpen = !menuOpen;
			openGroup = '';
		}}
	>
		<i class="fas fa-bars" aria-hidden="true"></i><span class="visually-hidden">Menu</span>
	</button>

	<nav id="site-nav" aria-label="Main">
		{#each items as item (item.label)}
			{#if 'children' in item}
				<div class="dropdown" class:open={openGroup === item.label}>
					<button
						type="button"
						class="dropdown-toggle"
						aria-expanded={openGroup === item.label}
						onclick={() => (openGroup = openGroup === item.label ? '' : item.label)}
					>
						<span class="icon">{item.label}</span>
					</button>
					<div class="dropdown-content">
						{#each item.children as c (c.href)}
							<a
								href={c.href}
								class:selected={isSelected(c.href)}
								aria-current={isSelected(c.href) ? 'page' : undefined}
							>
								{c.label}
							</a>
						{/each}
					</div>
				</div>
			{:else}
				<a
					href={item.href}
					class:selected={isSelected(item.href)}
					aria-current={isSelected(item.href) ? 'page' : undefined}
				>
					{item.label}
				</a>
			{/if}
		{/each}
	</nav>
</div>

<style>
	nav {
		display: flex;
		background-color: var(--nav-bg-color);

		> a,
		.dropdown-toggle {
			color: var(--link-color);
			display: block;
			box-shadow: 0 6px 12px 0 rgba(0, 0, 0, 0.2);
			border-radius: 5px;
			border: none;
			background: none;
			padding: 0.5em;
			margin: 0.5em;
			line-height: normal;
		}

		> a:hover,
		.dropdown-toggle:hover {
			color: var(--link-hover);
			background-color: oklch(from var(--nav-bg-color) calc(l * 0.9) c h);
			text-decoration: underline;
			cursor: pointer;
		}

		a.selected {
			color: #eee;
			box-shadow: 0 8px 16px 0 rgba(0, 0, 0, 0.6);
			background-color: var(--main-color);
			cursor: default;

			&:hover {
				text-decoration: none;
			}
		}
	}

	.dropdown {
		position: relative;
	}

	.icon::after {
		display: inline-block;
		font-family: 'Font Awesome 5 Free';
		font-weight: 900;
		content: '\f107';
		margin-left: 0.5em;
	}

	.dropdown-content {
		display: none;
		position: absolute;
		background-color: var(--nav-drop-bg-color);
		min-width: 160px;
		box-shadow: 0 8px 16px 0 rgba(0, 0, 0, 0.2);
		padding: 0.5em 0.75em;
		z-index: 1;

		a {
			display: block;
			margin: 0;
			padding: 0.5em;
			border-radius: 5px;
			font-size: 0.85em;

			&:hover {
				background-color: oklch(from var(--nav-drop-bg-color) calc(l * 0.9) c h);
			}

			&.selected:hover {
				background-color: var(--main-color);
			}
		}
	}

	.dropdown.open .dropdown-content {
		display: block;
	}

	.nav-toggle {
		display: none;
	}

	@media screen and (max-width: 560px) {
		.nav-toggle {
			display: block;
			width: 100%;
			text-align: left;
			margin: 0;
			border: none;
			border-radius: 0;
			background-color: var(--nav-bg-color);
			color: var(--text-color);
			padding: 0.5em;

			i {
				font-size: 1.2em;
			}

			&:not(:disabled):hover {
				background-color: var(--nav-bg-color);
				color: var(--text-color);
			}
		}

		.nav-vertical {
			nav {
				display: none;
				position: absolute;
				z-index: 1;

				> a,
				.dropdown-toggle {
					min-width: 160px;
					box-shadow: 0 8px 16px 0 rgba(0, 0, 0, 0.2);
					padding: 0.5em 0.75em;
					margin: 0.5em;
					text-align: left;
				}

				.icon::after {
					content: '\f105';
				}
			}

			&.open nav {
				display: block;
			}
		}
	}
</style>
