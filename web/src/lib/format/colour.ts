// Colour for the shelf and the harbour, derived rather than configured (decision #107): an image
// icon brings its own colour, and anything else takes a hue from its service id. Pure functions, so
// the canvas that reads an image's pixels stays at the edge.

export type RGB = { r: number; g: number; b: number };

/** The hues a glyph or letter tile can take. None is near the rose of `down` (hue ~25). */
export const TILE_HUES = [60, 100, 140, 175, 200, 230, 255, 285, 315] as const;

/** Below this chroma an icon is grey, and its ship is drawn grey rather than given a hue. */
const GREY_CHROMA = 0.03;

/** One of TILE_HUES, the same for the same id on every load (FNV-1a over the UTF-16 code units). */
export function hueForId(id: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < id.length; i++) {
		hash ^= id.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return TILE_HUES[hash % TILE_HUES.length]!;
}

/** The alpha-weighted average of RGBA pixels, or null when nothing in them is visible. */
export function averageRGB(pixels: Uint8ClampedArray): RGB | null {
	let r = 0;
	let g = 0;
	let b = 0;
	let weight = 0;
	for (let i = 0; i + 3 < pixels.length; i += 4) {
		const alpha = pixels[i + 3]!;
		r += pixels[i]! * alpha;
		g += pixels[i + 1]! * alpha;
		b += pixels[i + 2]! * alpha;
		weight += alpha;
	}
	if (weight === 0) return null;
	return { r: Math.round(r / weight), g: Math.round(g / weight), b: Math.round(b / weight) };
}

function linear(channel: number): number {
	const v = channel / 255;
	return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/** sRGB to OKLCH (Björn Ottosson's OKLab), with lightness 0 to 1 and hue in degrees. */
export function rgbToOklch({ r, g, b }: RGB): { l: number; c: number; h: number } {
	const [lr, lg, lb] = [linear(r), linear(g), linear(b)];
	const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
	const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
	const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
	const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
	const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
	const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
	const h = (Math.atan2(B, A) * 180) / Math.PI;
	return { l: L, c: Math.hypot(A, B), h: h < 0 ? h + 360 : h };
}

const SHIP_GREY = 'oklch(62% 0.015 240)';

/**
 * A ship's paint. The lightness is pinned and the chroma capped, so a vivid icon and a muted one
 * dock side by side without one shouting.
 */
export function shipColour(source: { rgb: RGB } | { hue: number }): string {
	if ('hue' in source) return `oklch(60% 0.11 ${source.hue})`;
	const { c, h } = rgbToOklch(source.rgb);
	if (c < GREY_CHROMA) return SHIP_GREY;
	return `oklch(60% ${Number(Math.min(c, 0.11).toFixed(3))} ${Math.round(h)})`;
}

/** The tile a glyph or a letter sits on, and the ink it is drawn in. */
export function tileColours(hue: number): { background: string; ink: string } {
	return { background: `oklch(44% 0.09 ${hue})`, ink: `oklch(95% 0.045 ${hue})` };
}
