import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import type { ServiceStatus } from '#lib/api/types';
import { harbourLayout, HARBOUR_SIZES, type HarbourSize } from './harbour';

type Dock = { id: string; name: string; status: ServiceStatus };

function section(title: string, ...services: Dock[]) {
	return { id: title.toLowerCase(), title, services };
}
const dock = (id: string, status: ServiceStatus = 'ok'): Dock => ({ id, name: id, status });

const sections = [
	section('First', dock('alpha'), dock('beta', 'down'), dock('gamma')),
	section('Second', dock('delta', 'degraded'), dock('epsilon', 'disabled'))
];

describe('harbourLayout', () => {
	test('gives every service one berth, in the order the config lists them', () => {
		const layout = harbourLayout(sections, 'phone');

		expect(layout.berths.map((berth) => berth.id)).toEqual([
			'alpha',
			'beta',
			'gamma',
			'delta',
			'epsilon'
		]);
		const xs = layout.berths.map((berth) => berth.cx);
		expect([...xs].sort((a, b) => a - b)).toEqual(xs);
	});

	test('leaves a wider jetty between sections than between berths', () => {
		const { berths } = harbourLayout(sections, 'phone');
		const within = berths[1]!.cx - berths[0]!.cx;
		const across = berths[3]!.cx - berths[2]!.cx;

		expect(across).toBeGreaterThan(within);
	});

	test('names each group after its section, and skips a section with nothing in it', () => {
		const layout = harbourLayout([...sections, section('Empty')], 'phone');

		expect(layout.groups.map((group) => group.title)).toEqual(['First', 'Second']);
	});

	test('marks the berths with something wrong, which are the ones the desktop names', () => {
		const { berths } = harbourLayout(sections, 'wide');

		expect(berths.filter((berth) => berth.problem).map((berth) => berth.id)).toEqual([
			'beta',
			'delta'
		]);
	});

	test('draws the same ship for the same name, so the harbour does not shuffle between polls', () => {
		expect(harbourLayout(sections, 'phone')).toEqual(harbourLayout(sections, 'phone'));
	});

	test('keeps every ship inside the drawing, however many services there are', () => {
		fc.assert(
			fc.property(
				fc.array(fc.array(fc.string({ minLength: 1, maxLength: 24 }), { maxLength: 30 }), {
					maxLength: 5
				}),
				fc.constantFrom<HarbourSize>('phone', 'wide', 'mini'),
				(groups, size) => {
					const input = groups.map((names, i) =>
						section(
							`S${i}`,
							...names.map((name, j) => ({ id: `${i}-${j}`, name, status: 'ok' as const }))
						)
					);
					const { width, height, berths } = harbourLayout(input, size);
					expect(width).toBe(HARBOUR_SIZES[size].width);
					for (const berth of berths) {
						expect(berth.cx - berth.halfWidth).toBeGreaterThanOrEqual(0);
						expect(berth.cx + berth.halfWidth).toBeLessThanOrEqual(width);
						expect(berth.top + berth.length + berth.bow).toBeLessThanOrEqual(height);
						expect(berth.hull).toMatch(/^M[\d.\s-]+Q/);
					}
				}
			)
		);
	});

	test('has no berths and no piers for an empty estate', () => {
		const layout = harbourLayout([], 'phone');

		expect(layout.berths).toEqual([]);
		expect(layout.piers).toEqual([]);
	});
});
