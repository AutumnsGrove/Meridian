import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { averageRGB, hueForId, rgbToOklch, shipColour, TILE_HUES, tileColours } from './colour';

describe('hueForId', () => {
	test('is stable, so a service keeps its colour across reloads', () => {
		expect(hueForId('gitea')).toBe(hueForId('gitea'));
	});

	test('always lands on one of the tile hues, none of which is the rose of down', () => {
		fc.assert(
			fc.property(fc.string(), (id) => {
				const hue = hueForId(id);
				expect(TILE_HUES).toContain(hue);
				expect(hue < 45 || hue > 345).toBe(false);
			})
		);
	});

	test('spreads different ids over more than one hue', () => {
		const hues = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(hueForId));
		expect(hues.size).toBeGreaterThan(3);
	});
});

describe('averageRGB', () => {
	test('weights each pixel by its alpha, so a transparent corner does not grey the colour', () => {
		// one opaque red pixel and one fully transparent white one
		const pixels = new Uint8ClampedArray([255, 0, 0, 255, 255, 255, 255, 0]);
		expect(averageRGB(pixels)).toEqual({ r: 255, g: 0, b: 0 });
	});

	test('averages opaque pixels evenly', () => {
		const pixels = new Uint8ClampedArray([0, 0, 0, 255, 200, 100, 50, 255]);
		expect(averageRGB(pixels)).toEqual({ r: 100, g: 50, b: 25 });
	});

	test('never leaves the 0 to 255 range, whatever bytes an image decodes to', () => {
		fc.assert(
			fc.property(fc.uint8Array({ maxLength: 64 }), (bytes) => {
				const rgb = averageRGB(new Uint8ClampedArray(bytes));
				if (rgb === null) return;
				for (const channel of [rgb.r, rgb.g, rgb.b]) {
					expect(channel).toBeGreaterThanOrEqual(0);
					expect(channel).toBeLessThanOrEqual(255);
				}
			})
		);
	});

	test('has nothing to say about an image with no visible pixel', () => {
		expect(averageRGB(new Uint8ClampedArray([9, 9, 9, 0]))).toBeNull();
		expect(averageRGB(new Uint8ClampedArray([]))).toBeNull();
	});
});

describe('rgbToOklch', () => {
	test('matches the reference value for sRGB red', () => {
		const { l, c, h } = rgbToOklch({ r: 255, g: 0, b: 0 });
		expect(l).toBeCloseTo(0.628, 3);
		expect(c).toBeCloseTo(0.2577, 3);
		expect(h).toBeCloseTo(29.23, 1);
	});

	test('gives white full lightness and no chroma', () => {
		const { l, c } = rgbToOklch({ r: 255, g: 255, b: 255 });
		expect(l).toBeCloseTo(1, 3);
		expect(c).toBeCloseTo(0, 3);
	});
});

describe('shipColour', () => {
	test('keeps an image icon’s hue but pins the lightness, so no ship is louder than another', () => {
		expect(shipColour({ rgb: { r: 255, g: 0, b: 0 } })).toBe('oklch(60% 0.11 29)');
		expect(shipColour({ rgb: { r: 0, g: 40, b: 0 } })).toMatch(/^oklch\(60% /);
	});

	test('draws a grey icon as a grey ship rather than inventing a hue', () => {
		expect(shipColour({ rgb: { r: 128, g: 128, b: 128 } })).toBe('oklch(62% 0.015 240)');
	});

	test('uses the derived hue for an icon with no colour of its own', () => {
		expect(shipColour({ hue: 200 })).toBe('oklch(60% 0.11 200)');
	});
});

describe('tileColours', () => {
	test('gives a glyph or a letter a dark tile and light ink in the same hue', () => {
		expect(tileColours(140)).toEqual({
			background: 'oklch(44% 0.09 140)',
			ink: 'oklch(95% 0.045 140)'
		});
	});
});
