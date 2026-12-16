<script lang="ts">
	import type { Section } from '#lib/api/types';
	import Tile from './Tile.svelte';

	let {
		section,
		now,
		tray = false,
		lit = null,
		onpoint
	}: {
		section: Section;
		now: number;
		/** Later sections sit on a tray, a step back from the first (docs/DESIGN.md "Launcher"). */
		tray?: boolean;
		lit?: string | null;
		onpoint?: (id: string | null) => void;
	} = $props();
</script>

<!-- An empty section renders nothing at all, not a heading over blank space (docs/DESIGN.md). -->
{#if section.services.length > 0}
	<section class="shelf" class:tray aria-labelledby="section-{section.id}">
		<div class="head">
			<h2 class="title" id="section-{section.id}">{section.title}</h2>
			<span class="count" aria-hidden="true">{section.services.length}</span>
		</div>
		<ul class="apps">
			{#each section.services as service (service.id)}
				<li>
					<Tile {service} {now} lit={lit === service.id} {onpoint} />
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	.shelf {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}

	.title {
		font: 600 13px var(--font-display);
		color: var(--color-text-dim);
	}

	.count {
		font-size: var(--fs-meta);
		color: var(--color-text-faint);
		font-variant-numeric: tabular-nums;
	}

	.apps {
		display: grid;
		/* Four to a row on a 390px phone, fewer at 200% zoom, more on a desktop: the width decides. */
		grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
		gap: 20px 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.tray {
		--icon-size: 52px;
	}

	.tray .apps {
		padding: 18px 12px 16px;
		background: var(--color-surface);
		border-radius: 26px;
		box-shadow: inset 0 0 0 1px var(--color-border);
	}

	@media (min-width: 768px) {
		.apps {
			grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
			gap: 28px 12px;
		}

		.tray {
			--icon-size: 60px;
		}
	}
</style>
