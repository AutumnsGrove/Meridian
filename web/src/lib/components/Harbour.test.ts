import { render, screen } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import type { Section, ServiceStatus } from '#lib/api/types';
import { loadStatus } from '../../../test/golden';
import Harbour from './Harbour.svelte';

const status = loadStatus('status.all-ok.golden.json');
const template = status.sections[0]!.services[0]!;

function section(title: string, services: [string, ServiceStatus][]): Section {
	return {
		id: title.toLowerCase(),
		title,
		services: services.map(([id, s]) => ({ ...template, id, name: id, status: s }))
	};
}

const sections = [
	section('First', [
		['alpha', 'ok'],
		['beta', 'down'],
		['gamma', 'unknown']
	]),
	section('Second', [
		['delta', 'degraded'],
		['epsilon', 'disabled']
	])
];
const colours = { alpha: 'oklch(60% 0.11 100)' };

function berth(container: HTMLElement, id: string): Element {
	const found = container.querySelector(`[data-berth="${id}"]`);
	if (!found) throw new Error(`no berth for ${id}`);
	return found;
}

describe('Harbour', () => {
	test('is one picture, named by the count it shows', () => {
		render(Harbour, { sections, size: 'phone', colours, label: '3 of 4 services in their berths' });

		expect(screen.getByRole('img', { name: '3 of 4 services in their berths' })).toBeTruthy();
	});

	test('docks a healthy ship in its icon’s colour', () => {
		const { container } = render(Harbour, { sections, size: 'phone', colours, label: '' });

		const hull = berth(container, 'alpha').querySelector('path');
		expect(hull?.getAttribute('fill')).toBe('oklch(60% 0.11 100)');
	});

	test('leaves a down service’s berth empty, with a cross where the ship should be', () => {
		const { container } = render(Harbour, { sections, size: 'phone', colours, label: '' });

		const empty = berth(container, 'beta');
		expect(empty.classList.contains('empty')).toBe(true);
		expect(empty.querySelector('.cross')).toBeTruthy();
	});

	test('draws every other state as a different shape, not only a different colour', () => {
		const { container } = render(Harbour, { sections, size: 'phone', colours, label: '' });

		const shapes = ['alpha', 'gamma', 'delta', 'epsilon'].map(
			(id) => berth(container, id).getAttribute('data-shape') ?? ''
		);
		expect(new Set(shapes).size).toBe(4);
	});

	test('on a desktop, names only the berths with something wrong until one is pointed at', () => {
		const { container } = render(Harbour, {
			sections,
			size: 'wide',
			colours,
			label: '',
			lit: 'alpha'
		});

		const shown = [...container.querySelectorAll('.slip-name:not(.quiet)')].map(
			(n) => n.textContent
		);
		expect(shown.sort()).toEqual(['alpha', 'beta', 'delta']);
	});

	test('draws two sections that share a title, because only section ids must be unique', () => {
		const twins = [section('Same', [['alpha', 'ok']]), section('Same', [['beta', 'ok']])].map(
			(s, i) => ({ ...s, id: `twin-${i}` })
		);

		const { container } = render(Harbour, { sections: twins, size: 'phone', colours, label: '' });

		expect(container.querySelectorAll('.group')).toHaveLength(2);
	});

	test('names each section in the water on a phone, and nothing in the folded bar', () => {
		const phone = render(Harbour, { sections, size: 'phone', colours, label: '' });
		expect(phone.container.textContent).toContain('First');
		expect(phone.container.textContent).toContain('Second');
		phone.unmount();

		const { container } = render(Harbour, { sections, size: 'mini', colours, label: '' });
		expect(container.textContent?.trim()).toBe('');
		expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
	});
});
