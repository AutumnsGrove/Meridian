// Ship paint for the harbour (decision #109). An image icon is measured once in the browser and its
// average colour, pinned to the harbour's lightness, paints its ship. Everything else is left to its
// derived hue, which the harbour fills in itself.

import type { Section } from '#lib/api/types';
import { averageRGB, shipColour, type RGB } from '#lib/format/colour';

/** Reads an image's average colour through a 16px canvas, or null when it cannot be read. */
export function measureImage(src: string): Promise<RGB | null> {
	return new Promise((resolve) => {
		if (typeof Image === 'undefined') return resolve(null);
		const image = new Image();
		image.onload = () => {
			const canvas = document.createElement('canvas');
			canvas.width = 16;
			canvas.height = 16;
			const context = canvas.getContext('2d');
			if (!context) return resolve(null);
			context.drawImage(image, 0, 0, 16, 16);
			try {
				resolve(averageRGB(context.getImageData(0, 0, 16, 16).data));
			} catch {
				resolve(null);
			}
		};
		image.onerror = () => resolve(null);
		image.src = src;
	});
}

export function createShipColours(measure: (src: string) => Promise<RGB | null> = measureImage) {
	const colours = $state<Record<string, string>>({});
	// Bookkeeping, not state: nothing renders from it, so it is a plain record rather than reactive.
	const seen: Record<string, true> = {};

	/** Measures any image icon not seen before; a redrawn icon has a new path and is measured again. */
	function sync(sections: Section[]): void {
		for (const service of sections.flatMap((section) => section.services)) {
			if (!('image' in service.icon)) continue;
			const key = `${service.id} ${service.icon.image}`;
			if (seen[key]) continue;
			seen[key] = true;
			void measure(service.icon.image).then((rgb) => {
				if (rgb) colours[service.id] = shipColour({ rgb });
			});
		}
	}

	return {
		get colours() {
			return colours;
		},
		sync
	};
}
