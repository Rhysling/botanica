<script lang="ts">
	import '#lib/admin.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<div class="admin">
	{@render children()}
</div>
