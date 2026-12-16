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
	// The image each service's paint belongs to. Bookkeeping, not state: nothing renders from it, so it
	// is a plain record rather than reactive.
	const painting: Record<string, string> = {};

	/**
	 * Measures an image icon the first time it is seen, and again whenever the config points the
	 * service at a different file. A service that stops having an image loses its paint, and a
	 * measurement that lands after its icon changed is dropped, so a reload never leaves a stale colour.
	 */
	function sync(sections: Section[]): void {
		for (const service of sections.flatMap((section) => section.services)) {
			const image = 'image' in service.icon ? service.icon.image : null;
			if (image === painting[service.id]) continue;
			delete colours[service.id];
			if (image === null) {
				delete painting[service.id];
				continue;
			}
			painting[service.id] = image;
			void measure(image).then((rgb) => {
				if (rgb && painting[service.id] === image) colours[service.id] = shipColour({ rgb });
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
