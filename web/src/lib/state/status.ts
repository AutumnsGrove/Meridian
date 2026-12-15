import { ageLabel } from '#lib/format/age';
import type { Service, ServiceStatus, Status, Vital } from '#lib/api/types';
import type { PollState } from './poller';

const STATUS_WORDS: Record<ServiceStatus, string> = {
	ok: 'healthy',
	degraded: 'degraded',
	down: 'down',
	unknown: 'unknown',
	disabled: 'disabled'
};

/** A vital this old is shown faint with its age, never hidden (docs/DESIGN.md "Launcher"). */
export const STALE_VITAL_S = 300;

/** The word a status is spoken as, used by the tile label and the status mark's hidden text. */
export function statusWord(status: ServiceStatus): string {
	return STATUS_WORDS[status];
}

/** The count under the headline, as the server counted it: degraded is up, disabled is not counted. */
export function summaryLabel(status: Status): string {
	return `${status.summary.up} of ${status.summary.total} up`;
}

/** Every down service, across sections, in config order. */
export function downServices(status: Status): Service[] {
	return status.sections.flatMap((section) => section.services.filter((s) => s.status === 'down'));
}

/** Who is down, as the headline names them: one or two by name, three or more by count. */
function downNames(down: Service[]): string {
	if (down.length <= 2) return down.map((s) => s.name).join(' and ');
	return `${down.length} services`;
}

const anyDegraded = (status: Status): boolean =>
	status.sections.some((section) => section.services.some((s) => s.status === 'degraded'));

/**
 * The state of the estate in words (docs/DESIGN.md "Launcher"). `alert` is the part drawn in rose,
 * the names of what is down; `text` is the rest. Degraded counts as up on the server, so it is
 * checked before the count, or a degraded estate would read as all up.
 */
export function headline(status: Status): { alert: string | null; text: string } {
	const down = downServices(status);
	if (down.length > 0) {
		return { alert: downNames(down), text: down.length === 1 ? ' needs you.' : ' need you.' };
	}
	if (anyDegraded(status)) return { alert: null, text: 'Up, mostly.' };
	const { up, total } = status.summary;
	if (up === total) return { alert: null, text: `All ${total} up.` };
	return { alert: null, text: `${up} of ${total} up.` };
}

/** The headline in two or three words, for the bar the harbour folds into. */
export function foldedLabel(status: Status): string {
	const down = downServices(status);
	if (down.length > 0) return `${downNames(down)} down`;
	return headline(status).text.replace(/\.$/, '');
}

/** The harbour's accessible name: the count it draws, and nothing else. */
export function harbourLabel(status: Status): string {
	return `${status.summary.up} of ${status.summary.total} services in their berths`;
}

/** How fresh the page is, from the server's own clock. */
export function checkedLabel(status: Status, now: number): string {
	const age = ageLabel(status.generated_at, now);
	return age === 'now' ? 'checked just now' : `checked ${age} ago`;
}

/**
 * Where a tile's single link goes. A down service that can be restarted offers a way into its
 * control row instead of a link to a page that cannot answer (docs/DESIGN.md "Launcher").
 */
export function restartHref(service: Service): string | null {
	if (service.status !== 'down') return null;
	if (!service.control?.actions.includes('restart')) return null;
	return `/control#${service.id}`;
}

export type VitalTone = 'normal' | 'stale' | 'failed';

/** How old a vital's reading is, in whole seconds, measured by the clock its label is drawn from. */
function vitalAgeSeconds(vital: Vital, now: number): number {
	const then = Date.parse(vital.at);
	if (Number.isNaN(then)) return 0;
	return Math.max(0, Math.floor((now - then) / 1000));
}

/**
 * How a vital should be drawn: failing first, then simply old. The age is the one the label shows,
 * not the one the response carried, so a value can never read "5m ago" in full brightness until the
 * next poll (docs/DESIGN.md "Launcher").
 */
export function vitalTone(vital: Vital, now: number): VitalTone {
	if (vital.failing) return 'failed';
	if (vitalAgeSeconds(vital, now) > STALE_VITAL_S) return 'stale';
	return 'normal';
}

/** A vital's value with its age once it is old enough to say: "3 online · 2m ago". */
export function vitalText(vital: Vital, now: number): string {
	const age = ageLabel(vital.at, now);
	return age === 'now' ? vital.value : `${vital.value} · ${age} ago`;
}

/** The subtitle a tile shows when it has no vital to show: why it is down, or what it is. */
export function tileMeta(service: Service): string {
	return service.reason !== '' ? service.reason : service.description;
}

/** What to say when the last request failed, or null when it did not. */
export function bannerText(state: PollState, now: number): string | null {
	if (state.error === null) return null;
	if (state.lastGoodAt === null) return "Can't reach Meridian";
	return `Can't reach Meridian, showing data from ${ageLabel(state.lastGoodAt, now)} ago`;
}
