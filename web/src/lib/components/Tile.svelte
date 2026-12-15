<script lang="ts">
	import type { Service } from '#lib/api/types';
	import { restartHref, statusWord, tileMeta, vitalText, vitalTone } from '#lib/state/status';
	import AppIcon from './AppIcon.svelte';
	import StatusMark from './StatusMark.svelte';

	let {
		service,
		now,
		lit = false,
		onpoint
	}: {
		service: Service;
		now: number;
		/** The harbour's ship for this service is being pointed at. */
		lit?: boolean;
		onpoint?: (id: string | null) => void;
	} = $props();

	// One interactive target per cell. A down service that can be restarted offers its control row
	// instead of a page that cannot answer; the restart affordance is that same link, never a second
	// target nested inside the first (docs/DESIGN.md "Launcher", decision #73).
	const controlHref = $derived(restartHref(service));
	const href = $derived(controlHref ?? (service.url === '' ? null : service.url));
	const [first, ...rest] = $derived(service.vitals);
</script>

{#snippet vital(v: Service['vitals'][number])}
	<span class="visually-hidden">{v.label}</span>
	{vitalText(v, now)}
{/snippet}

{#snippet body()}
	<span class="icon">
		<AppIcon {service} />
		<!-- Healthy is quiet on the shelf: its docked ship in the harbour is its mark (decision #107). -->
		{#if service.status !== 'ok'}
			<span class="badge badge-{service.status}">
				<StatusMark status={service.status} showLabel={false} />
			</span>
		{/if}
	</span>
	<span class="name">{service.name}</span>
	<span class="visually-hidden">{statusWord(service.status)}</span>
	{#if controlHref}
		<span class="under restart">restart →</span>
		<span class="visually-hidden">{tileMeta(service)}</span>
	{:else if service.status === 'down'}
		<span class="under">{tileMeta(service)}</span>
	{:else if service.status === 'disabled'}
		<span class="under">off</span>
	{:else if first}
		<span class="under vital vital-{vitalTone(first, now)}">{@render vital(first)}</span>
		{#each rest as more (more.label)}
			<span class="visually-hidden">{@render vital(more)}</span>
		{/each}
	{:else}
		<span class="under">{tileMeta(service)}</span>
	{/if}
{/snippet}

<!-- The cell's accessible name is its content (decision #78): the status word and each vital's
     label are hidden from sight, not from a screen reader, so there is no aria-label to keep in sync. -->
{#if href}
	<a
		class="tile is-{service.status}"
		class:lit
		{href}
		rel="noopener noreferrer"
		onpointerenter={() => onpoint?.(service.id)}
		onpointerleave={() => onpoint?.(null)}
	>
		{@render body()}
	</a>
{:else}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="tile is-{service.status}"
		class:lit
		onpointerenter={() => onpoint?.(service.id)}
		onpointerleave={() => onpoint?.(null)}
	>
		{@render body()}
	</div>
{/if}

<style>
	.tile {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		min-width: var(--touch);
		min-height: var(--touch);
		padding: 2px 0;
		text-align: center;
		border-radius: 14px;
		color: var(--color-text);
	}

	.icon {
		position: relative;
	}

	.icon :global(.app-icon) {
		box-shadow:
			0 0 0 1px oklch(100% 0 0 / 0.07),
			0 6px 16px oklch(0% 0 0 / 0.35);
		transition: transform 0.15s;
	}

	a.tile:active .icon :global(.app-icon) {
		transform: scale(0.94);
	}

	.tile.lit .icon :global(.app-icon) {
		transform: translateY(-3px);
	}

	.tile.lit .name {
		color: var(--color-accent);
	}

	.name,
	.under {
		max-width: 100%;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.name {
		font-size: 12.5px;
		font-weight: 450;
	}

	.under {
		margin-top: -4px;
		font-size: 11.5px;
		color: var(--color-text-dim);
		font-variant-numeric: tabular-nums;
	}

	/* Old or failing readings are kept and dimmed, never hidden (docs/DESIGN.md "Launcher"). */
	.vital-stale,
	.vital-failed {
		color: var(--color-text-faint);
	}

	.restart {
		font-weight: 500;
		color: var(--color-accent);
	}

	.badge {
		position: absolute;
		top: -6px;
		right: -6px;
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: var(--color-bg);
		box-shadow: 0 0 0 2px var(--color-bg);
	}

	.badge-down {
		background: var(--status-down);
	}

	.badge-down :global(.mark) {
		color: var(--color-bg);
		font-weight: 700;
	}

	.is-down .icon :global(.app-icon) {
		filter: grayscale(1) brightness(0.6);
	}

	.is-disabled .icon :global(.app-icon) {
		opacity: 0.38;
		filter: saturate(0.2);
	}

	.is-disabled .name {
		color: var(--color-text-faint);
	}
</style>
