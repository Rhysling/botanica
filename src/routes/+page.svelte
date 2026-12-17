<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<h1>Botanica</h1>
<p>Migration in progress. {data.listed} plants listed.</p>
