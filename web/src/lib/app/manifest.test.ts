import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// The Home Screen icon set (homelab project-start section 2.16, #51): every icon the manifest names
// exists at the size it claims, maskable art has its own entries, and the one file iOS reads for the
// Home Screen is linked from the head. The set is rendered once from web/icon/meridian.svg (and
// meridian-maskable.svg for the maskable pair) and committed; the build never runs the generator.

// Vitest runs from web/, as every other test here assumes.
const at = (path: string) => resolve(path);
const read = (path: string) => readFileSync(at(path));
const appHtml = read('src/app.html').toString();

type Icon = { src: string; sizes: string; type: string; purpose?: string };
const manifest = JSON.parse(read('static/manifest.webmanifest').toString()) as {
	name: string;
	short_name: string;
	start_url: string;
	scope: string;
	display: string;
	theme_color: string;
	background_color: string;
	icons: Icon[];
};

// A PNG's width and height are the first two fields of its IHDR chunk: big-endian, at bytes 16 and
// 20, straight after the signature and the chunk header.
function pngSize(src: string): string {
	const bytes = read(`static${src}`);
	return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

describe('the web manifest', () => {
	it('has what an installable app needs', () => {
		expect(manifest.name).toBe('Meridian');
		expect(manifest.short_name).toBeTruthy();
		expect(manifest.start_url).toBe('/');
		expect(manifest.scope).toBe('/');
		expect(manifest.display).toBe('standalone');
		expect(manifest.theme_color).toBe('#1b1712');
		expect(manifest.background_color).toBe('#1b1712');
	});

	it('is linked from the shell', () => {
		expect(appHtml).toContain(
			'<link rel="manifest" href="%sveltekit.assets%/manifest.webmanifest"'
		);
	});

	it('has a 192 and a 512 for each purpose, as separate entries', () => {
		for (const purpose of ['any', 'maskable']) {
			const sizes = manifest.icons
				.filter((icon) => icon.type === 'image/png' && icon.purpose === purpose)
				.map((icon) => icon.sizes);
			expect(sizes, purpose).toEqual(expect.arrayContaining(['192x192', '512x512']));
		}
		for (const icon of manifest.icons) {
			expect(icon.purpose ?? 'any', icon.src).toMatch(/^(any|maskable)$/);
		}
	});

	it('points every icon at a file that exists, at the size the file really is', () => {
		for (const icon of manifest.icons) {
			expect(existsSync(at(`static${icon.src}`)), icon.src).toBe(true);
			if (icon.type === 'image/png') expect(pngSize(icon.src), icon.src).toBe(icon.sizes);
		}
	});
});

describe('the icon set', () => {
	it('is the whole house set', () => {
		for (const file of [
			'favicon.svg',
			'favicon-32.png',
			'apple-touch-icon.png',
			'icon-192.png',
			'icon-512.png',
			'maskable-192.png',
			'maskable-512.png'
		]) {
			expect(existsSync(at(`static/${file}`)), file).toBe(true);
		}
		expect(pngSize('/favicon-32.png')).toBe('32x32');
	});

	it('links the 180 px touch icon, the only file iOS reads for the Home Screen', () => {
		expect(appHtml).toContain(
			'<link rel="apple-touch-icon" href="%sveltekit.assets%/apple-touch-icon.png"'
		);
		expect(pngSize('/apple-touch-icon.png')).toBe('180x180');
	});

	it('has a maskable master that differs from the master only in its framing', () => {
		// The maskable set is the same drawing framed tighter, so every pier and boat sits inside the
		// central 80% circle. Anything else that differs is the two drifting apart.
		const unframed = (file: string) =>
			read(file)
				.toString()
				.replace(/<g id="frame" transform="[^"]*">/, '<g id="frame">');
		expect(read('icon/meridian-maskable.svg').equals(read('icon/meridian.svg'))).toBe(false);
		expect(unframed('icon/meridian-maskable.svg')).toBe(unframed('icon/meridian.svg'));
	});

	it('has the favicon in the head', () => {
		expect(appHtml).toContain(
			'<link rel="icon" href="%sveltekit.assets%/favicon.svg" type="image/svg+xml"'
		);
	});
});
