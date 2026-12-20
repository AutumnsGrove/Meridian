import { fireEvent, render, waitFor } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import AppIcon from './AppIcon.svelte';

const service = { id: 'gitea', name: 'Gitea' };

describe('AppIcon', () => {
	test('shows a local image as it is, and leaves the naming to the shelf', () => {
		const { container } = render(AppIcon, {
			service: { ...service, icon: { image: '/icons/gitea.png' } }
		});

		const img = container.querySelector('img');
		expect(img?.getAttribute('src')).toBe('/icons/gitea.png');
		expect(img?.getAttribute('alt')).toBe('');
	});

	test('falls back to the letter when the image cannot be loaded, never a broken picture', async () => {
		const { container } = render(AppIcon, {
			service: { ...service, icon: { image: '/icons/missing.png' } }
		});

		await fireEvent.error(container.querySelector('img')!);

		expect(container.querySelector('img')).toBeNull();
		expect(container.textContent?.trim()).toBe('G');
	});

	test('draws a Lucide glyph on a tile in the service’s derived hue', async () => {
		const { container } = render(AppIcon, {
			service: { ...service, icon: { lucide: 'sparkles' } }
		});

		await waitFor(() => expect(container.querySelector('svg.lucide-icon')).toBeTruthy());
		const tile = container.querySelector('.app-icon') as HTMLElement;
		expect(tile.getAttribute('style')).toContain('oklch(44% 0.09');
	});

	test('stands in the first letter when a fetched icon has never been cached', () => {
		const { container } = render(AppIcon, {
			service: { ...service, icon: {} }
		});

		expect(container.querySelector('img')).toBeNull();
		expect(container.textContent?.trim()).toBe('G');
	});

	test('stands in the first letter when a glyph name does not exist', async () => {
		const { container } = render(AppIcon, {
			service: { ...service, icon: { lucide: 'no-such-glyph-anywhere' } }
		});

		await waitFor(() => expect(container.textContent?.trim()).toBe('G'));
		expect(container.querySelector('svg')).toBeNull();
	});

	test('is hidden from a screen reader, which hears the name from the shelf instead', () => {
		const { container } = render(AppIcon, {
			service: { ...service, icon: { lucide: 'sparkles' } }
		});

		expect(container.querySelector('.app-icon')?.getAttribute('aria-hidden')).toBe('true');
	});
});
