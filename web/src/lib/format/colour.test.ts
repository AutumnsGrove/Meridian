import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { hueForId, rgbToOklch, shipColour, TILE_HUES, tileColours, tintOf } from './colour';

/** n pixels of one colour, alpha-encoded RGBA, ready for tintOf. */
function field(colour: [number, number, number], n: number, alpha = 255): number[] {
	return Array.from({ length: n }, () => [...colour, alpha]).flat();
}

/** How far apart two hues are on the wheel, in degrees. */
function gap(one: number, two: number): number {
	const d = Math.abs(one - two) % 360;
	return Math.min(d, 360 - d);
}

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

describe('tintOf', () => {
	test('takes a dark tile’s vivid mark, not the grey of its average', () => {
		// One green mark on fifteen near-black pixels: the plain average is a dark, nearly
		// colourless grey, which is what painted so many app icons grey.
		const pixels = new Uint8ClampedArray([...field([20, 22, 26], 15), ...field([0, 200, 0], 1)]);
		const tint = tintOf(pixels);
		const mark = rgbToOklch({ r: 0, g: 200, b: 0 });

		expect(tint).not.toBeNull();
		expect(tint!.c).toBeGreaterThan(0.1);
		expect(tint!.c).toBeCloseTo(mark.c, 2);
		expect(Math.abs(tint!.h - mark.h)).toBeLessThan(2);
	});

	test('takes a colour from the icon when two hues cancel on the wheel', () => {
		// Navy and gold sit almost opposite each other, so equal areas of them cancel and the angle
		// of what is left is rounding noise (green for one pair, magenta for a shade of gold). The
		// ship takes the strongest vote, which is always a colour in the icon.
		const pairs: [[number, number, number], [number, number, number]][] = [
			[
				[0, 0, 105],
				[255, 195, 45]
			],
			[
				[0, 0, 105],
				[240, 180, 15]
			]
		];
		for (const [one, two] of pairs) {
			const tint = tintOf(new Uint8ClampedArray([...field(one, 8), ...field(two, 8)]))!;
			const marks = [one, two].map(([r, g, b]) => rgbToOklch({ r, g, b }));
			const nearest = marks.reduce((best, mark) =>
				gap(mark.h, tint.h) < gap(best.h, tint.h) ? mark : best
			);

			expect(gap(tint.h, nearest.h)).toBeLessThan(1);
			expect(tint.c).toBeCloseTo(nearest.c, 2);
		}
	});

	test('still averages two hues that agree', () => {
		// Red and orange sit 30 degrees apart: their bisector is a real colour, not cancellation.
		const tint = tintOf(
			new Uint8ClampedArray([...field([255, 0, 0], 8), ...field([255, 128, 0], 8)])
		)!;
		const red = rgbToOklch({ r: 255, g: 0, b: 0 }).h;
		const orange = rgbToOklch({ r: 255, g: 128, b: 0 }).h;

		expect(tint.h).toBeGreaterThan(red);
		expect(tint.h).toBeLessThan(orange);
	});

	test('weights each pixel by its alpha, so a transparent corner does not grey the colour', () => {
		const opaque = new Uint8ClampedArray(field([255, 0, 0], 1));
		const withTransparent = new Uint8ClampedArray([...opaque, ...field([255, 255, 255], 4, 0)]);
		expect(tintOf(withTransparent)).toEqual(tintOf(opaque));
	});

	test('gives a grey icon no tint to paint with', () => {
		const tint = tintOf(new Uint8ClampedArray(field([128, 128, 128], 4)));
		expect(tint!.c).toBeLessThan(0.001);
	});

	test('has nothing to say about an image with no visible pixel', () => {
		expect(tintOf(new Uint8ClampedArray([9, 9, 9, 0]))).toBeNull();
		expect(tintOf(new Uint8ClampedArray([]))).toBeNull();
	});

	test('always returns a finite chroma and a hue on the wheel, whatever bytes an image decodes to', () => {
		fc.assert(
			fc.property(fc.uint8Array({ maxLength: 64 }), (bytes) => {
				const tint = tintOf(new Uint8ClampedArray(bytes));
				if (tint === null) return;
				expect(Number.isFinite(tint.c)).toBe(true);
				expect(tint.c).toBeGreaterThanOrEqual(0);
				expect(tint.h).toBeGreaterThanOrEqual(0);
				expect(tint.h).toBeLessThan(360);
			})
		);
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
		const red = tintOf(new Uint8ClampedArray(field([255, 0, 0], 1)))!;
		expect(shipColour({ tint: red })).toBe('oklch(60% 0.11 29)');
		const muted = tintOf(new Uint8ClampedArray(field([0, 40, 0], 1)))!;
		expect(shipColour({ tint: muted })).toMatch(/^oklch\(60% /);
	});

	test('draws a grey icon as a grey ship rather than inventing a hue', () => {
		const grey = tintOf(new Uint8ClampedArray(field([128, 128, 128], 1)))!;
		expect(shipColour({ tint: grey })).toBe('oklch(62% 0.015 240)');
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
