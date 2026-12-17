<script lang="ts">
	// Filter bar for /plants. The filter lives in the URL (q, nwn, avail), so results can be
	// bookmarked and Back works. Works without JavaScript as a plain GET form.
	import { goto } from '$app/navigation';
	import { plantsUrl, type PlantQuery } from '#lib/plant-query.ts';

	let { query }: { query: PlantQuery } = $props();

	// Local copies the visitor edits; reset whenever the URL's filter changes.
	let text = $state('');
	let nwNativeOnly = $state(false);
	let fullList = $state(true);

	$effect.pre(() => {
		text = query.text;
		nwNativeOnly = query.nwNativeOnly;
		fullList = !query.availableOnly;
	});

	function submit(e: SubmitEvent) {
		e.preventDefault();
		goto(plantsUrl({ text: text.trim(), nwNativeOnly, availableOnly: !fullList, page: 1 }));
	}
</script>

<form method="GET" action="/plants" onsubmit={submit}>
	<input type="hidden" name="f" value="1" />
	<label class="sep">
		Search:
		<input type="search" class="search-box" name="q" bind:value={text} placeholder="Name or Description" />
	</label>
	<label class="sep">
		NW Native:
		<input type="checkbox" name="nwn" value="1" bind:checked={nwNativeOnly} />
	</label>
	<label class="sep" title="All plants including not currently available">
		Full List:
		<input type="checkbox" name="full" value="1" bind:checked={fullList} />
	</label>
	<span class="sep" aria-hidden="true"><i class="fas fa-caret-left"></i><i class="fas fa-caret-right"></i></span>
	<button type="submit" class="link">Go</button>
	<span class="sep" aria-hidden="true">-</span>
	<a href="/plants">Cancel</a>
</form>

<style>
	form {
		display: contents;
	}

	input {
		margin: 0 0 0 0.25em;

		&[type='checkbox'] {
			position: relative;
			top: 2px;
		}
	}

	label,
	.sep {
		display: inline-block;
		margin-left: 0.5em;
	}

	a {
		display: inline-block;
		margin-left: 0.5em;
	}

	.search-box {
		width: 12em;
	}

	button.link {
		margin: 0 0 0 0.5em;
		padding: 0;
		border: none;
		background: none;
		color: var(--link-color);

		&:not(:disabled):hover {
			background: none;
			color: var(--link-hover);
			text-decoration: underline;
		}
	}
</style>
