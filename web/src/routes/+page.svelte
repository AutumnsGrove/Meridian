<script lang="ts">
	import { onMount } from 'svelte';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import Banner from '#lib/components/Banner.svelte';
	import Harbour from '#lib/components/Harbour.svelte';
	import MeridianMark from '#lib/components/MeridianMark.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Section from '#lib/components/Section.svelte';
	import StatusMark from '#lib/components/StatusMark.svelte';
	import { createLiveStatus } from '#lib/state/live.svelte';
	import { createShipColours } from '#lib/state/shipColours.svelte';
	import {
		bannerText,
		checkedLabel,
		downServices,
		foldedLabel,
		harbourLabel,
		headline,
		restartHref,
		summaryLabel,
		tileMeta
	} from '#lib/state/status';

	// The shelf with a harbour (docs/DESIGN.md "Launcher", decision #109).
	const live = createLiveStatus();
	const ships = createShipColours();
	onMount(live.start);

	const status = $derived(live.poll.status);
	const unreachable = $derived(bannerText(live.poll, live.now));
	const configRejected = $derived(
		status !== null && !status.config.ok
			? `The last config change was rejected, so the previous one is still serving. ${status.config.error}`
			: null
	);
	const said = $derived(status ? headline(status) : null);
	const down = $derived(status ? downServices(status) : []);
	const shelves = $derived(status ? status.sections.filter((s) => s.services.length > 0) : []);

	$effect(() => {
		if (status) ships.sync(status.sections);
	});

	/** The service being pointed at, on the shelf or in the harbour, so the other can light it. */
	let lit = $state<string | null>(null);
	const point = (id: string | null) => (lit = id);

	// After the first scroll the harbour folds into a bar: shown once the hero has gone under it.
	let hero = $state<HTMLElement | null>(null);
	let folded = $state(false);
	$effect(() => {
		if (!hero || typeof IntersectionObserver === 'undefined') return;
		const observer = new IntersectionObserver(
			([entry]) => (folded = entry !== undefined && !entry.isIntersecting),
			{ rootMargin: '-56px 0px 0px 0px' }
		);
		observer.observe(hero);
		return () => observer.disconnect();
	});
</script>

<svelte:head>
	<title>Meridian</title>
	<meta name="description" content="Every service on this box, and whether it is up." />
</svelte:head>

{#if status}
	<!-- Says nothing the hero and the shelf do not already say, so it is hidden from a screen reader. -->
	<div class="bar" class:folded aria-hidden="true">
		<MeridianMark />
		<span class="bar-harbour">
			<Harbour sections={status.sections} size="mini" colours={ships.colours} label="" />
		</span>
		<span class="bar-state" class:alert-text={down.length > 0}>
			{#if down.length > 0}<StatusMark status="down" showLabel={false} />{/if}
			{foldedLabel(status)}
		</span>
	</div>
{/if}

<main class="shell">
	<header class="top">
		<div class="brand">
			<MeridianMark />
			<h1 class="wordmark">Meridian</h1>
		</div>
		<a class="control touch-target" href="/control">
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
				<circle cx="16" cy="7" r="2" />
				<circle cx="10" cy="17" r="2" />
			</svg>
			<span>Control</span>
			<span class="visually-hidden">panel</span>
		</a>
	</header>

	{#if unreachable}
		<Banner text={unreachable} />
	{/if}
	{#if configRejected}
		<Banner text={configRejected} tone="warn" />
	{/if}

	{#if status && said}
		<section class="hero" bind:this={hero} aria-label="The state of every service">
			<span class="harbour-phone">
				<Harbour
					sections={status.sections}
					size="phone"
					colours={ships.colours}
					label={harbourLabel(status)}
				/>
			</span>
			<span class="harbour-wide">
				<Harbour
					sections={status.sections}
					size="wide"
					colours={ships.colours}
					label={harbourLabel(status)}
					{lit}
					onpoint={point}
				/>
			</span>
			<div class="state">
				<p class="headline">
					{#if said.alert}<span class="alert-name">{said.alert}</span>{/if}{said.text}
				</p>
				<p class="line">
					{summaryLabel(status)} · {checkedLabel(status, live.now)}
				</p>
			</div>
		</section>

		{#each down as service (service.id)}
			{@const href = restartHref(service)}
			{#snippet card()}
				<AppIcon {service} />
				<span class="alert-body">
					<b>{service.name} is down <StatusMark status="down" showLabel={false} /></b>
					<small>{tileMeta(service)}</small>
				</span>
				{#if href}<span class="go">restart →</span>{/if}
			{/snippet}
			{#if href}
				<a class="alert" {href}>{@render card()}</a>
			{:else}
				<div class="alert">{@render card()}</div>
			{/if}
		{/each}

		{#if status.search.buttons.length > 0}
			<div class="dock">
				<SearchBox buttons={status.search.buttons} />
			</div>
		{/if}

		{#each shelves as section, i (section.id)}
			<Section {section} now={live.now} tray={i > 0} {lit} onpoint={point} />
		{/each}
	{/if}
</main>

<style>
	.shell {
		display: flex;
		flex-direction: column;
		gap: 26px;
		max-width: 1040px;
		margin: 0 auto;
		/* room for the docked search at the bottom of a phone */
		padding: 14px 16px 150px;
	}

	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 12px;
		min-height: var(--touch);
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.wordmark {
		font: 650 17px var(--font-display);
		letter-spacing: -0.02em;
	}

	.control {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 0 16px 0 12px;
		font-size: 14px;
		font-weight: 500;
		color: var(--color-text);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: 999px;
	}

	.control svg {
		width: 18px;
		height: 18px;
		fill: none;
		stroke: var(--color-accent);
		stroke-width: 1.8;
		stroke-linecap: round;
	}

	.hero {
		overflow: hidden;
		border-radius: 26px;
		background: var(--color-water);
		box-shadow: inset 0 0 0 1px var(--color-water-line);
	}

	.harbour-wide {
		display: none;
	}

	.state {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 0 18px 18px;
	}

	.headline {
		font: 700 var(--fs-headline) / 0.98 var(--font-display);
		letter-spacing: -0.035em;
		text-wrap: balance;
	}

	.alert-name {
		color: var(--status-down);
	}

	.line {
		font-size: 12.5px;
		color: var(--color-text-dim);
		font-variant-numeric: tabular-nums;
	}

	.alert {
		--icon-size: 48px;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 14px;
		min-height: 76px;
		padding: 12px 16px 12px 12px;
		color: var(--color-text);
		border-radius: 20px;
		background: color-mix(in srgb, var(--status-down) 13%, var(--color-surface));
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--status-down) 55%, transparent);
	}

	.alert :global(.app-icon) {
		filter: grayscale(1) brightness(0.75);
	}

	.alert-body {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	.alert-body b {
		display: flex;
		align-items: center;
		gap: 7px;
		font-weight: 500;
	}

	.alert-body small {
		font-size: 13px;
		color: var(--color-text-dim);
	}

	.go {
		font-size: 14px;
		font-weight: 500;
		color: var(--color-accent);
		white-space: nowrap;
	}

	/* Search lives where the thumb is (docs/DESIGN.md "Search"). */
	.dock {
		position: fixed;
		inset: auto 0 0 0;
		z-index: 5;
		padding: 26px 16px 18px;
		background: linear-gradient(to bottom, transparent, var(--color-bg) 26px);
	}

	.dock :global(.search) {
		max-width: none;
		padding: 8px;
		background: color-mix(in srgb, var(--color-surface-2) 88%, transparent);
		backdrop-filter: blur(14px);
		border-radius: 22px;
		box-shadow:
			inset 0 0 0 1px var(--color-border-strong),
			var(--shadow-float);
	}

	/* The harbour folded into a bar, once the hero has scrolled away. */
	.bar {
		position: fixed;
		inset: 0 0 auto 0;
		z-index: 10;
		display: flex;
		align-items: center;
		gap: 12px;
		height: 56px;
		padding: 0 16px;
		--mark-size: 28px;
		background: color-mix(in srgb, var(--color-water) 90%, transparent);
		backdrop-filter: blur(14px);
		box-shadow:
			0 1px 0 var(--color-water-line),
			var(--shadow-bar);
		transform: translateY(-100%);
		opacity: 0;
		transition:
			transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1),
			opacity 0.2s;
	}

	.bar.folded {
		transform: none;
		opacity: 1;
	}

	.bar-harbour {
		flex: 0 1 136px;
		min-width: 0;
	}

	.bar-state {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-left: auto;
		font: 650 15px var(--font-display);
		white-space: nowrap;
	}

	.bar-state.alert-text {
		color: var(--status-down);
	}

	@media (min-width: 768px) {
		.shell {
			padding: 28px 32px 56px;
			gap: 36px;
		}

		.harbour-phone,
		.bar {
			display: none;
		}

		.harbour-wide {
			display: block;
		}

		.state {
			flex-direction: row;
			align-items: flex-end;
			justify-content: space-between;
			gap: 32px;
			padding: 4px 30px 28px;
		}

		.alert {
			max-width: 640px;
		}

		.dock {
			position: static;
			padding: 0;
			background: none;
		}

		.dock :global(.search) {
			max-width: 760px;
			flex-direction: row;
		}

		/* In one row the field gives way, never a button label: a wrapped label reads as two buttons. */
		.dock :global(.search .field) {
			flex: 1;
			min-width: 0;
		}

		.dock :global(.search .buttons) {
			flex: none;
		}

		.dock :global(.search .buttons .button) {
			flex: none;
			padding: 0 22px;
			white-space: nowrap;
		}
	}
</style>
