<!-- Meridian's own mark (#51): the harbour seen from above, a quay, four piers and two ships in. The
     hero draws the same harbour from live state; this is its still form for the corner. -->
<svg class="mark" viewBox="0 0 24 24" aria-hidden="true">
	<rect width="24" height="24" class="water" />
	<g transform="translate(4.8 4.8) scale(0.6)" class="ink">
		<path d="M2.5 5h19" stroke-width="2.6" />
		<path d="M4.5 5v14M9.5 5v14M14.5 5v14M19.5 5v14" stroke-width="1.4" />
		<rect x="5.9" y="7.5" width="2.2" height="8" rx="1.1" class="ship" />
		<rect x="15.9" y="7.5" width="2.2" height="6.5" rx="1.1" class="ship" />
	</g>
</svg>

<style>
	.mark {
		display: block;
		flex: none;
		width: var(--mark-size, 34px);
		height: var(--mark-size, 34px);
		border-radius: calc(var(--mark-size, 34px) * 0.27);
		box-shadow: 0 0 0 1px var(--color-edge);
	}

	.water {
		fill: var(--color-water);
	}

	.ink {
		fill: none;
		stroke: var(--color-accent);
		stroke-linecap: round;
	}

	.ship {
		fill: var(--color-accent);
		stroke: none;
	}
</style>
