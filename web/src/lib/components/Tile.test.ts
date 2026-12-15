import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { loadStatus, serviceNamed } from '../../../test/golden';
import type { Vital } from '#lib/api/types';
import Tile from './Tile.svelte';

const status = loadStatus('status.all-ok.golden.json');
const now = Date.parse(status.generated_at);
const gitea = serviceNamed(status, 'Gitea');
const backup = serviceNamed(status, 'Backup daemon');

describe('Tile', () => {
	test('the whole tile is one link to the service, in the same tab', () => {
		render(Tile, { service: gitea, now });

		const link = screen.getByRole('link', { name: /^Gitea healthy version 1\.22\.0$/ });

		expect(link.getAttribute('href')).toBe('https://git.example.org');
		expect(link.getAttribute('rel')).toBe('noopener noreferrer');
		expect(link.getAttribute('target')).toBeNull();
	});

	test('a service with no URL is not a link at all, and still says what it is', () => {
		const { container } = render(Tile, { service: backup, now });
		const tile = screen.getByText('Backup daemon').closest('.tile');

		expect(screen.queryByRole('link')).toBeNull();
		expect(container.querySelector('.tile')).toBe(tile);
		expect(tile?.textContent).toContain('healthy');
		expect(tile?.textContent).toContain('no web surface at all');
	});

	test('a down service that can be restarted offers one link into its control row', () => {
		render(Tile, { service: { ...gitea, status: 'down' }, now });

		const link = screen.getByRole('link');

		expect(link.getAttribute('href')).toBe('/control#gitea');
		expect(link.textContent).toContain('restart →');
	});

	test('a down service that cannot be restarted has no restart affordance', () => {
		render(Tile, { service: { ...gitea, status: 'down', control: null }, now });

		expect(screen.queryByText('restart →')).toBeNull();
		expect(screen.getByRole('link').getAttribute('href')).toBe('https://git.example.org');
	});

	test('a healthy service never shows the restart affordance, even when it could restart', () => {
		render(Tile, { service: gitea, now });

		expect(screen.queryByText('restart →')).toBeNull();
	});

	test('shows the reason instead of a description once a service is down', () => {
		const down = loadStatus('status.one-down.golden.json');
		const jellyfin = serviceNamed(down, 'Jellyfin');

		render(Tile, { service: jellyfin, now });

		expect(screen.getByText(jellyfin.reason)).toBeTruthy();
	});

	test('a stale vital keeps its last value, with its age, dimmed', () => {
		const stale: Vital = {
			...gitea.vitals[0],
			at: new Date(now - 6 * 60_000).toISOString(),
			age_s: 360,
			failing: false
		};

		render(Tile, { service: { ...gitea, vitals: [stale] }, now });

		const value = screen.getByText('1.22.0 · 6m ago');
		expect(value.className).toContain('vital-stale');
	});

	test('a failing vital is dimmed and says how old its reading is', () => {
		const degraded = loadStatus('status.degraded-stale-vital.golden.json');
		const failing = serviceNamed(degraded, 'Gitea');

		render(Tile, { service: failing, now });

		const value = screen.getByText('1.22.0 · 9m ago');
		expect(value.className).toContain('vital-failed');
	});

	test('a healthy tile draws no mark, because its docked ship already does', () => {
		const { container } = render(Tile, { service: gitea, now });

		expect(container.querySelector('.badge')).toBeNull();
		expect(screen.getByText('healthy')).toBeTruthy();
	});

	test.each(['degraded', 'down', 'unknown', 'disabled'] as const)(
		'a %s tile wears its mark on the icon',
		(status) => {
			const { container } = render(Tile, { service: { ...gitea, status }, now });

			expect(container.querySelector(`.badge .mark-${status}`)).toBeTruthy();
		}
	);

	test('draws the first vital and reads any others to a screen reader', () => {
		const second: Vital = { ...gitea.vitals[0]!, label: 'commits', value: '12' };

		const { container } = render(Tile, {
			service: { ...gitea, vitals: [gitea.vitals[0]!, second] },
			now
		});

		expect(container.querySelector('.under')?.textContent).toContain('1.22.0');
		expect(screen.getByText('12').closest('.visually-hidden')).toBeTruthy();
	});

	test('a disabled service says it is off rather than showing an old reading', () => {
		render(Tile, { service: { ...gitea, status: 'disabled' }, now });

		expect(screen.getByText('off')).toBeTruthy();
		expect(screen.queryByText('1.22.0')).toBeNull();
	});

	test('a down service with a restart still tells a screen reader why it is down', () => {
		render(Tile, { service: { ...gitea, status: 'down', reason: 'connection refused' }, now });

		expect(screen.getByText('restart →')).toBeTruthy();
		expect(screen.getByText('connection refused').closest('.visually-hidden')).toBeTruthy();
	});

	test('pointing at a tile says which service it is, so the harbour can light its ship', async () => {
		const pointed: (string | null)[] = [];
		render(Tile, { service: gitea, now, onpoint: (id: string | null) => pointed.push(id) });

		const link = screen.getByRole('link');
		await fireEvent.pointerEnter(link);
		await fireEvent.pointerLeave(link);

		expect(pointed).toEqual(['gitea', null]);
	});

	test('shows the app’s icon, which a screen reader skips', () => {
		const { container } = render(Tile, { service: gitea, now });

		expect(container.querySelector('.app-icon')?.getAttribute('aria-hidden')).toBe('true');
	});

	test.each([
		{ status: 'ok', word: 'healthy' },
		{ status: 'degraded', word: 'degraded' },
		{ status: 'down', word: 'down' },
		{ status: 'unknown', word: 'unknown' },
		{ status: 'disabled', word: 'disabled' }
	] as const)('a $status tile says "$word" to a screen reader', ({ status, word }) => {
		render(Tile, { service: { ...gitea, status }, now });

		expect(screen.getByText(word)).toBeTruthy();
	});
});
