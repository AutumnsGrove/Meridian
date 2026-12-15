import { loadStatus, serviceNamed } from '../../../test/golden';
import { describe, expect, test } from 'vitest';
import type { PollState } from './poller';
import { initialPollState } from './poller';
import {
	bannerText,
	checkedLabel,
	downServices,
	foldedLabel,
	harbourLabel,
	headline,
	restartHref,
	statusWord,
	summaryLabel,
	vitalText,
	vitalTone
} from './status';
import { SERVICE_STATUSES, type Status } from '#lib/api/types';

const status = loadStatus('status.all-ok.golden.json');
const now = Date.parse(status.generated_at);

describe('statusWord', () => {
	test.each([
		{ status: 'ok', want: 'healthy' },
		{ status: 'degraded', want: 'degraded' },
		{ status: 'down', want: 'down' },
		{ status: 'unknown', want: 'unknown' },
		{ status: 'disabled', want: 'disabled' }
	] as const)('speaks $status as $want, not as colour alone', ({ status, want }) => {
		expect(statusWord(status)).toBe(want);
	});

	test('has a word for every status in the closed set', () => {
		for (const status of SERVICE_STATUSES) {
			expect(statusWord(status)).not.toBe('');
		}
	});
});

describe('summaryLabel', () => {
	test('is the up count over the total, as the server counted them', () => {
		expect(summaryLabel(status)).toBe('4 of 4 up');
	});
});

/** The all-ok fixture with these services set to these states. */
function withStates(
	states: Record<string, Status['sections'][number]['services'][number]['status']>
): Status {
	const sections = status.sections.map((section) => ({
		...section,
		services: section.services.map((s) =>
			s.name in states ? { ...s, status: states[s.name]! } : s
		)
	}));
	return { ...status, sections };
}

describe('headline', () => {
	test('says everything is up when it is', () => {
		expect(headline(status)).toEqual({ alert: null, text: 'All 4 up.' });
	});

	test('names the service that is down, first, so it can be drawn in rose', () => {
		const down = loadStatus('status.one-down.golden.json');
		expect(headline(down)).toEqual({ alert: 'Jellyfin', text: ' needs you.' });
	});

	test('names two down services, and counts three or more', () => {
		expect(headline(withStates({ Jellyfin: 'down', Gitea: 'down' }))).toEqual({
			alert: 'Jellyfin and Gitea',
			text: ' need you.'
		});
		expect(headline(withStates({ Jellyfin: 'down', Gitea: 'down', Metrics: 'down' }))).toEqual({
			alert: '3 services',
			text: ' need you.'
		});
	});

	test('does not call a degraded estate all up, even though the server counts it as up', () => {
		const degraded = loadStatus('status.degraded-stale-vital.golden.json');
		expect(headline(degraded)).toEqual({ alert: null, text: 'Up, mostly.' });
	});

	test('falls back to the plain count when some services have not answered yet', () => {
		const unknown = { ...withStates({ Jellyfin: 'unknown' }), summary: { up: 3, total: 4 } };
		expect(headline(unknown)).toEqual({ alert: null, text: '3 of 4 up.' });
	});
});

describe('foldedLabel', () => {
	test('says the headline in two or three words for the folded bar', () => {
		expect(foldedLabel(status)).toBe('All 4 up');
		expect(foldedLabel(loadStatus('status.one-down.golden.json'))).toBe('Jellyfin down');
		expect(foldedLabel(loadStatus('status.degraded-stale-vital.golden.json'))).toBe('Up, mostly');
	});
});

describe('harbourLabel', () => {
	test('is the count the harbour draws, as one sentence for a screen reader', () => {
		expect(harbourLabel(status)).toBe('4 of 4 services in their berths');
	});
});

describe('checkedLabel', () => {
	test('says how fresh the page is, in the same steps as every other age on it', () => {
		expect(checkedLabel(status, now)).toBe('checked just now');
		expect(checkedLabel(status, now + 8_000)).toBe('checked just now');
		expect(checkedLabel(status, now + 3 * 60_000)).toBe('checked 3m ago');
	});
});

describe('downServices', () => {
	test('lists every down service, across sections, in config order', () => {
		const down = withStates({ Gitea: 'down', Jellyfin: 'down' });
		expect(downServices(down).map((s) => s.name)).toEqual(['Jellyfin', 'Gitea']);
		expect(downServices(status)).toEqual([]);
	});
});

describe('restartHref', () => {
	test('a down service with a restart action links to its control row', () => {
		const gitea = serviceNamed(status, 'Gitea');

		expect(restartHref({ ...gitea, status: 'down' })).toBe('/control#gitea');
	});

	test('a healthy service has no restart affordance, even when it could be restarted', () => {
		expect(restartHref(serviceNamed(status, 'Gitea'))).toBeNull();
	});

	test('a down service the control plane cannot restart has none either', () => {
		const down = loadStatus('status.one-down.golden.json');
		const jellyfin = serviceNamed(down, 'Jellyfin');
		const noRestart = {
			target: 'jellyfin',
			actions: ['stop'],
			update_disabled_reason: '',
			dns: false
		};

		expect(restartHref({ ...jellyfin, control: noRestart })).toBeNull();
		expect(restartHref({ ...jellyfin, control: null })).toBeNull();
	});
});

describe('vitalTone', () => {
	const gitea = serviceNamed(status, 'Gitea');
	const vital = gitea.vitals[0];
	const agedBy = (seconds: number) => ({
		...vital,
		at: new Date(now - seconds * 1000).toISOString()
	});

	test('a fresh, passing vital is normal', () => {
		expect(vitalTone(agedBy(5), now)).toBe('normal');
	});

	test('a failing vital is failed even when it is the newest reading', () => {
		expect(vitalTone({ ...agedBy(0), failing: true }, now)).toBe('failed');
	});

	test('a passing vital older than five minutes is stale', () => {
		expect(vitalTone(agedBy(300), now)).toBe('normal');
		expect(vitalTone(agedBy(301), now)).toBe('stale');
	});

	test('dims on the same clock the label is drawn from, so the two cannot disagree', () => {
		const fiveMinutes = agedBy(301);

		expect(vitalText(fiveMinutes, now)).toBe('1.22.0 · 5m ago');
		expect(vitalTone(fiveMinutes, now)).toBe('stale');
	});

	test('a timestamp the browser cannot read counts as fresh, never as stale', () => {
		expect(vitalTone({ ...vital, at: 'not a timestamp' }, now)).toBe('normal');
	});

	test('a reading from the future is fresh, so clock skew does not dim the page', () => {
		expect(vitalTone(agedBy(-60), now)).toBe('normal');
	});
});

describe('vitalText', () => {
	const vital = { label: 'peers', value: '3 online', at: '', age_s: 5, failing: false };

	test('shows the value alone while it is fresh', () => {
		expect(vitalText({ ...vital, at: new Date(now - 5000).toISOString() }, now)).toBe('3 online');
	});

	test('adds how old the reading is once it is a minute old', () => {
		expect(vitalText({ ...vital, at: new Date(now - 120_000).toISOString() }, now)).toBe(
			'3 online · 2m ago'
		);
	});
});

describe('bannerText', () => {
	const good = { ...initialPollState(), lastGoodAt: now - 120_000 };

	test('says nothing while the last request succeeded', () => {
		expect(bannerText({ ...good, status }, now)).toBeNull();
	});

	test('says which data is still on screen after a failure', () => {
		expect(bannerText({ ...good, status, error: 'status 502' } as PollState, now)).toBe(
			"Can't reach Meridian, showing data from 2m ago"
		);
	});

	test('says only that it is unreachable before the first answer', () => {
		expect(bannerText({ ...initialPollState(), error: 'Failed to fetch' }, now)).toBe(
			"Can't reach Meridian"
		);
	});
});
