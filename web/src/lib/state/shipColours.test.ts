import { describe, expect, test, vi } from 'vitest';
import { loadStatus } from '../../../test/golden';
import type { Section } from '#lib/api/types';
import { createShipColours } from './shipColours.svelte';

const status = loadStatus('status.all-ok.golden.json');
const template = status.sections[0]!.services[0]!;

const sections: Section[] = [
	{
		id: 'one',
		title: 'One',
		services: [
			{ ...template, id: 'pictured', icon: { image: '/icons/pictured.png' } },
			{ ...template, id: 'glyphed', icon: { lucide: 'sparkles' } }
		]
	}
];

describe('createShipColours', () => {
	test('paints a ship from its image icon once the image has been measured', async () => {
		const measure = vi.fn(async () => ({ r: 255, g: 0, b: 0 }));
		const ships = createShipColours(measure);

		ships.sync(sections);
		await vi.waitFor(() => expect(ships.colours['pictured']).toBe('oklch(60% 0.11 29)'));

		expect(measure).toHaveBeenCalledWith('/icons/pictured.png');
		expect(ships.colours['glyphed']).toBeUndefined();
	});

	test('measures each image once, not on every poll', async () => {
		const measure = vi.fn(async () => ({ r: 0, g: 0, b: 255 }));
		const ships = createShipColours(measure);

		ships.sync(sections);
		ships.sync(sections);
		await vi.waitFor(() => expect(ships.colours['pictured']).toBeDefined());

		expect(measure).toHaveBeenCalledTimes(1);
	});

	test('forgets an image’s paint once the icon is no longer that image', async () => {
		const ships = createShipColours(async () => ({ r: 255, g: 0, b: 0 }));

		ships.sync(sections);
		await vi.waitFor(() => expect(ships.colours['pictured']).toBeDefined());

		const reloaded: Section[] = [
			{
				...sections[0]!,
				services: [{ ...sections[0]!.services[0]!, icon: { lucide: 'sparkles' } }]
			}
		];
		ships.sync(reloaded);

		expect(ships.colours['pictured']).toBeUndefined();
	});

	test('ignores a measurement that lands after the icon has changed', async () => {
		let finish: (rgb: { r: number; g: number; b: number }) => void = () => {};
		const slow = vi.fn(() => new Promise<{ r: number; g: number; b: number }>((r) => (finish = r)));
		const ships = createShipColours(slow);

		ships.sync(sections);
		const reloaded: Section[] = [
			{
				...sections[0]!,
				services: [{ ...sections[0]!.services[0]!, icon: { lucide: 'sparkles' } }]
			}
		];
		ships.sync(reloaded);
		finish({ r: 255, g: 0, b: 0 });
		await Promise.resolve();

		expect(ships.colours['pictured']).toBeUndefined();
	});

	test('leaves a ship to its derived hue when the image cannot be read', async () => {
		const measure = vi.fn(async () => null);
		const ships = createShipColours(measure);

		ships.sync(sections);
		await vi.waitFor(() => expect(measure).toHaveBeenCalled());

		expect(ships.colours['pictured']).toBeUndefined();
	});
});
