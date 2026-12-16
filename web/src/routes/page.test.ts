import { render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { loadStatus } from '../../test/golden';
import type { Status } from '#lib/api/types';
import Page from './+page.svelte';

const status = loadStatus('status.all-ok.golden.json');

function stubFetch(body: Status = status): ReturnType<typeof vi.fn> {
	const fake = vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));
	vi.stubGlobal('fetch', fake);
	return fake;
}

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('the launcher route', () => {
	test('shows the state in words, the harbour, the search buttons and every section', async () => {
		const fetch = stubFetch();

		render(Page);

		await waitFor(() => expect(screen.getByText('All 4 up.')).toBeTruthy());
		expect(fetch).toHaveBeenCalledWith('/api/status', expect.anything());
		expect(screen.getByText(/4 of 4 up/)).toBeTruthy();
		expect(screen.getAllByRole('img', { name: '4 of 4 services in their berths' })).toHaveLength(2);
		expect(screen.getByRole('searchbox')).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Search the web' })).toBeTruthy();
		expect(screen.getByRole('heading', { name: 'Media' })).toBeTruthy();
		expect(screen.getByRole('heading', { name: 'Development' })).toBeTruthy();
	});

	test('puts Meridian’s mark and name in the corner', async () => {
		stubFetch();

		render(Page);

		expect(screen.getByRole('heading', { level: 1, name: 'Meridian' })).toBeTruthy();
	});

	test('offers one way into the control page and nothing that changes state', async () => {
		stubFetch();

		render(Page);

		await waitFor(() => expect(screen.getByText('All 4 up.')).toBeTruthy());

		const control = screen.getByRole('link', { name: /Control panel/ });
		expect(control.getAttribute('href')).toBe('/control');
		// The launcher itself never acts: the only buttons on the page are the search engines.
		expect(screen.getAllByRole('button').map((button) => button.textContent?.trim())).toEqual([
			'Search the web'
		]);
	});

	test('names what is down, and says why above the shelf', async () => {
		const down = loadStatus('status.one-down.golden.json');
		stubFetch(down);

		render(Page);

		await waitFor(() =>
			expect(screen.getByText('Jellyfin', { selector: '.alert-name' })).toBeTruthy()
		);
		const headline = document.querySelector('.headline');
		expect(headline?.textContent).toBe('Jellyfin needs you.');
		const alert = document.querySelector('.alert');
		expect(alert?.textContent).toContain('Jellyfin is down');
	});

	test('the alert for a down service that can be restarted is one link into its control row', async () => {
		const down = loadStatus('status.one-down.golden.json');
		const restartable: Status = {
			...down,
			sections: down.sections.map((section) => ({
				...section,
				services: section.services.map((s) =>
					s.status === 'down'
						? {
								...s,
								control: {
									target: s.id,
									actions: ['restart'],
									update_disabled_reason: '',
									dns: false
								}
							}
						: s
				)
			}))
		};
		stubFetch(restartable);

		render(Page);

		await waitFor(() => expect(document.querySelector('a.alert')).toBeTruthy());
		const alert = document.querySelector('a.alert');
		expect(alert?.getAttribute('href')).toMatch(/^\/control#/);
		expect(alert?.textContent).toContain('restart →');
	});

	test('keeps the last good data and says so when the next request fails', async () => {
		vi.useFakeTimers();
		let answer = new Response(JSON.stringify(status), { status: 200 });
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => answer)
		);

		render(Page);
		await vi.advanceTimersByTimeAsync(0);
		expect(screen.getByText('All 4 up.')).toBeTruthy();

		answer = new Response('down', { status: 502 });
		await vi.advanceTimersByTimeAsync(15_000);

		expect(screen.getByRole('status').textContent).toContain("Can't reach Meridian");
		expect(screen.getByText('All 4 up.')).toBeTruthy();
	});

	test('says the config was rejected while still serving the old one', async () => {
		const rejected = loadStatus('status.config-rejected.golden.json');
		stubFetch(rejected);

		render(Page);

		await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
		expect(screen.getByRole('status').textContent).toContain('The last config change was rejected');
	});
});
