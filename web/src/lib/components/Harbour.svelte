<script lang="ts">
	import type { Section } from '#lib/api/types';
	import { hueForId, shipColour } from '#lib/format/colour';
	import { harbourLayout, type HarbourSize } from '#lib/format/harbour';

	// Meridian's mark drawn from live state (docs/DESIGN.md "Launcher"): a docked ship is a healthy
	// service, an empty berth a down one. It is a picture over the shelf, never a target, so its whole
	// accessible name is the count it shows; the shelf says everything else.
	let {
		sections,
		size,
		colours,
		label,
		lit = null,
		onpoint
	}: {
		sections: Section[];
		size: HarbourSize;
		/** A ship's paint by service id; a service missing here takes its derived hue. */
		colours: Record<string, string>;
		label: string;
		/** The service being pointed at, here or on the shelf. */
		lit?: string | null;
		onpoint?: (id: string | null) => void;
	} = $props();

	const uid = $props.id();
	const layout = $derived(harbourLayout(sections, size));
	const mini = $derived(size === 'mini');

	const SHAPES = {
		ok: 'docked',
		degraded: 'half',
		down: 'empty',
		unknown: 'dashed',
		disabled: 'dotted'
	} as const;

	/** Depth contours: they say "this is water", and nothing else. */
	const contours = $derived.by(() => {
		if (mini) return [];
		const { width, height } = layout;
		return [0, 1, 2, 3, 4].map((k) => {
			const y = height * 0.5 + k * height * 0.12;
			const swell = (5 + k * 2) * (k % 2 ? 1 : -1);
			let d = `M0 ${y}`;
			for (let x = 0; x < width; x += width / 5) {
				d += ` Q${x + width / 10} ${y + swell} ${x + width / 5} ${y}`;
			}
			return { d, opacity: 0.7 - k * 0.1 };
		});
	});

	const paint = (id: string): string => colours[id] ?? shipColour({ hue: hueForId(id) });
</script>

<svg
	class="harbour harbour-{size}"
	viewBox="0 0 {layout.width} {layout.height}"
	role={mini ? undefined : 'img'}
	aria-label={mini ? undefined : label}
	aria-hidden={mini ? 'true' : undefined}
>
	{#each contours as contour, k (k)}
		<path class="contour" d={contour.d} opacity={contour.opacity} />
	{/each}
	<rect class="quay" width={layout.width} height={layout.quay} />
	{#each layout.piers as pier, k (k)}
		<rect
			class="quay"
			x={pier.x - pier.width / 2}
			y={layout.quay}
			width={pier.width}
			height={layout.pierEnd - layout.quay}
			rx="1"
		/>
	{/each}

	{#each layout.berths as berth, i (berth.id)}
		{@const hw = berth.halfWidth}
		{#if berth.status === 'down'}
			{@const m = Math.max(2.5, hw * 0.55)}
			{@const cy = berth.top + berth.length * 0.5}
			<g class="berth empty" data-berth={berth.id} data-shape={SHAPES.down}>
				<path class="outline down" d={berth.hull} />
				<path
					class="cross"
					d="M{berth.cx - m} {cy - m}l{m * 2} {m * 2}M{berth.cx + m} {cy - m}l{-m * 2} {m * 2}"
				/>
				{#if !mini}
					<circle
						class="ripple"
						cx={berth.cx}
						cy={berth.top + berth.length + berth.bow + 4}
						r={hw * 0.6}
					/>
				{/if}
			</g>
		{:else}
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<g
				class="berth ship"
				class:lit={lit === berth.id}
				data-berth={berth.id}
				data-shape={SHAPES[berth.status]}
				style="--i: {i}"
				onpointerenter={() => onpoint?.(berth.id)}
				onpointerleave={() => onpoint?.(null)}
			>
				{#if berth.status === 'ok'}
					<path d={berth.hull} fill={paint(berth.id)} />
					{#if !mini}
						<rect
							class="deck"
							x={berth.cx - hw * 0.5}
							y={berth.top + berth.length * 0.14}
							width={hw}
							height={berth.length * 0.3}
							rx={hw * 0.3}
						/>
					{/if}
				{:else if berth.status === 'degraded'}
					<clipPath id="{uid}-{berth.id}">
						<rect x={berth.cx - hw} y={berth.top} width={hw} height={berth.length + berth.bow} />
					</clipPath>
					<path class="half" d={berth.hull} clip-path="url(#{uid}-{berth.id})" />
					<path class="outline degraded" d={berth.hull} />
				{:else}
					<path class="outline {berth.status}" d={berth.hull} />
				{/if}
			</g>
		{/if}
		{#if size === 'wide'}
			<text
				class="slip-name slip-{berth.status}"
				class:quiet={!berth.problem && lit !== berth.id}
				x={berth.cx}
				y={layout.pierEnd + 22}
				text-anchor="middle"
			>
				{berth.name.split(' ')[0]}
			</text>
		{/if}
	{/each}

	{#if size === 'phone'}
		{#each layout.groups as group (group.title)}
			<text class="group" x={group.x} y={layout.pierEnd + 14}>{group.title}</text>
		{/each}
	{/if}
</svg>

<style>
	.harbour {
		display: block;
		width: 100%;
		height: auto;
	}

	.contour {
		fill: none;
		stroke: var(--color-water-line);
	}

	.quay {
		fill: var(--color-quay);
	}

	.deck {
		fill: oklch(100% 0 0 / 0.24);
	}

	.outline {
		fill: none;
		stroke-width: 1.4;
	}

	.harbour-mini .outline {
		stroke-width: 0.9;
	}

	.outline.down {
		stroke: var(--status-down);
		stroke-dasharray: 4 4;
	}

	.harbour-mini .outline.down {
		stroke-dasharray: 2 2;
	}

	.outline.degraded {
		stroke: var(--status-degraded);
	}

	.half {
		fill: var(--status-degraded);
	}

	.outline.unknown {
		stroke: var(--status-unknown);
		stroke-dasharray: 4 3;
	}

	.outline.disabled {
		stroke: var(--color-text-faint);
		stroke-dasharray: 1.5 3.5;
	}

	.cross {
		fill: none;
		stroke: var(--status-down);
		stroke-width: 2.4;
		stroke-linecap: round;
	}

	.harbour-mini .cross {
		stroke-width: 1.5;
	}

	/* Ships sail into their berths one after another: the state arriving, not decoration. */
	.ship {
		animation: sail 0.8s cubic-bezier(0.2, 0.75, 0.25, 1) both;
		animation-delay: calc(var(--i) * 45ms + 120ms);
		transition: filter 0.15s;
	}

	.harbour-mini .ship {
		animation: none;
	}

	.ship.lit {
		filter: brightness(1.3) drop-shadow(0 0 7px oklch(100% 0 0 / 0.35));
	}

	@keyframes sail {
		from {
			transform: translateY(54px);
			opacity: 0;
		}
		55% {
			opacity: 1;
		}
	}

	.ripple {
		fill: none;
		stroke: var(--status-down);
		stroke-width: 1.2;
		transform-box: fill-box;
		transform-origin: center;
		animation: ripple 2.6s ease-out infinite;
	}

	@keyframes ripple {
		from {
			transform: scale(0.4);
			opacity: 0.8;
		}
		to {
			transform: scale(2.4);
			opacity: 0;
		}
	}

	.group {
		font: 400 10.5px var(--font-ui);
		fill: var(--color-text-faint);
	}

	.slip-name {
		font: 400 11.5px var(--font-ui);
		fill: var(--color-text-dim);
		transition: opacity 0.15s;
	}

	.slip-name.quiet {
		opacity: 0;
	}

	.slip-down {
		fill: var(--status-down);
	}

	.slip-degraded {
		fill: var(--status-degraded);
	}

	@media (prefers-reduced-motion: reduce) {
		.ship {
			animation: none;
		}

		.ripple {
			display: none;
		}
	}
</style>
