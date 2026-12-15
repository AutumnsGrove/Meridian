<script lang="ts">
	import type { Component } from 'svelte';
	import type { Icon } from '#lib/api/types';
	import { hueForId, tileColours } from '#lib/format/colour';

	// An app's icon, from config (decision #43): a local image as it is, a Lucide glyph on a tile in a
	// hue derived from the service id, or the first letter when there is neither. Meridian owns the
	// shape, the app owns the art (docs/DESIGN.md "Launcher"). Decorative: the shelf names the app.

	// Every Lucide glyph is its own lazily loaded chunk, so a page fetches only the few its config
	// names rather than the whole set; a name with no file here falls back to the letter.
	const GLYPHS = import.meta.glob<{ default: Component }>(
		'/node_modules/@lucide/svelte/dist/icons/*.svelte'
	);
	const glyphKey = (name: string) => `/node_modules/@lucide/svelte/dist/icons/${name}.svelte`;

	let { service }: { service: { id: string; name: string; icon: Icon } } = $props();

	const colours = $derived(tileColours(hueForId(service.id)));
	/** The image path that failed to load, so a missing file shows the letter, not a broken picture. */
	let broken = $state<string | null>(null);
	const image = $derived(
		'image' in service.icon && service.icon.image !== broken ? service.icon.image : null
	);
	const loader = $derived(
		'lucide' in service.icon ? GLYPHS[glyphKey(service.icon.lucide)] : undefined
	);

	let glyph = $state<Component | null>(null);

	$effect(() => {
		glyph = null;
		const load = loader;
		if (!load) return;
		let current = true;
		load().then(
			(module) => {
				if (current) glyph = module.default;
			},
			() => {}
		);
		return () => {
			current = false;
		};
	});
</script>

{#if image}
	<span class="app-icon" aria-hidden="true">
		<img src={image} alt="" onerror={() => (broken = image)} />
	</span>
{:else}
	<span
		class="app-icon ground"
		aria-hidden="true"
		style="--ground: {colours.background}; --ink: {colours.ink}"
	>
		{#if glyph}
			{@const Glyph = glyph}
			<Glyph strokeWidth={1.8} />
		{:else if !loader}
			<span class="letter">{service.name.slice(0, 1).toUpperCase()}</span>
		{/if}
	</span>
{/if}

<style>
	.app-icon {
		--size: var(--icon-size, var(--icon));
		display: grid;
		place-items: center;
		flex: none;
		width: var(--size);
		height: var(--size);
		overflow: hidden;
		border-radius: calc(var(--size) * 0.28);
		box-shadow: 0 0 0 1px var(--color-edge);
	}

	.ground {
		background: var(--ground);
		color: var(--ink);
	}

	img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.app-icon :global(svg) {
		width: 46%;
		height: 46%;
	}

	.letter {
		font: 500 calc(var(--size) * 0.4) / 1 var(--font-ui);
	}
</style>
