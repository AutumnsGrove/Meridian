// The harbour's geometry (docs/DESIGN.md "Launcher"): Meridian's mark seen from above, one berth per
// service, grouped by section. Pure, so the drawing is tested without a DOM and the component only
// paints what this returns.

import type { ServiceStatus } from '#lib/api/types';

export type HarbourSize = 'phone' | 'wide' | 'mini';

type Dimensions = {
	width: number;
	height: number;
	padX: number;
	/** The jetty between two sections. */
	gap: number;
	quay: number;
	pierEnd: number;
	/** Where a ship's stern sits, and the longest hull and bow it may have. */
	top: number;
	length: number;
	bow: number;
	maxHalfWidth: number;
	pier: number;
};

/** One drawing at three sizes: the phone hero, the desktop hero, and the folded bar's miniature. */
export const HARBOUR_SIZES: Record<HarbourSize, Dimensions> = {
	phone: {
		width: 358,
		height: 132,
		padX: 14,
		gap: 16,
		quay: 22,
		pierEnd: 112,
		top: 30,
		length: 54,
		bow: 16,
		maxHalfWidth: 8,
		pier: 2.2
	},
	wide: {
		width: 976,
		height: 206,
		padX: 28,
		gap: 40,
		quay: 28,
		pierEnd: 168,
		top: 40,
		length: 86,
		bow: 24,
		maxHalfWidth: 17,
		pier: 2.2
	},
	mini: {
		width: 136,
		height: 30,
		padX: 1,
		gap: 7,
		quay: 3,
		pierEnd: 30,
		top: 5,
		length: 14,
		bow: 6,
		maxHalfWidth: 3.4,
		pier: 0.8
	}
};

export type Berth = {
	id: string;
	name: string;
	status: ServiceStatus;
	/** Down or degraded: the berths the desktop names. */
	problem: boolean;
	cx: number;
	top: number;
	halfWidth: number;
	/** The straight part of the hull, and the bow below it. */
	length: number;
	bow: number;
	hull: string;
};

export type HarbourLayout = {
	width: number;
	height: number;
	quay: number;
	pierEnd: number;
	berths: Berth[];
	piers: { x: number; width: number }[];
	groups: { title: string; x: number }[];
};

type Input = { title: string; services: { id: string; name: string; status: ServiceStatus }[] };

const round = (n: number): number => Math.round(n * 100) / 100;

/** 0.72 to 0.99 of the longest hull, from the name, so the row reads as ships rather than bars. */
function lengthFactor(name: string): number {
	return 0.72 + (((name.charCodeAt(0) || 0) * 7 + name.length * 13) % 28) / 100;
}

/** A hull seen from above: a rounded stern at the quay, straight sides, and a bow pointing out. */
function hullPath(cx: number, top: number, hw: number, length: number, bow: number): string {
	const r = hw * 0.55;
	const tip = top + length + bow;
	const p = (n: number) => round(n);
	return [
		`M${p(cx - hw)} ${p(top + r)}`,
		`Q${p(cx - hw)} ${p(top)} ${p(cx - hw + r)} ${p(top)}`,
		`H${p(cx + hw - r)}`,
		`Q${p(cx + hw)} ${p(top)} ${p(cx + hw)} ${p(top + r)}`,
		`V${p(top + length * 0.62)}`,
		`C${p(cx + hw)} ${p(top + length * 0.9)} ${p(cx + hw * 0.45)} ${p(top + length + bow * 0.55)} ${p(cx)} ${p(tip)}`,
		`C${p(cx - hw * 0.45)} ${p(top + length + bow * 0.55)} ${p(cx - hw)} ${p(top + length * 0.9)} ${p(cx - hw)} ${p(top + length * 0.62)}`,
		'Z'
	].join(' ');
}

export function harbourLayout(sections: Input[], size: HarbourSize): HarbourLayout {
	const d = HARBOUR_SIZES[size];
	const groups = sections.filter((section) => section.services.length > 0);
	const count = groups.reduce((sum, group) => sum + group.services.length, 0);
	const layout: HarbourLayout = {
		width: d.width,
		height: d.height,
		quay: d.quay,
		pierEnd: d.pierEnd,
		berths: [],
		piers: [],
		groups: []
	};
	if (count === 0) return layout;

	const slip = (d.width - d.padX * 2 - d.gap * (groups.length - 1)) / count;
	const halfWidth = round(Math.min(slip * 0.3, d.maxHalfWidth));
	let x = d.padX;
	for (const group of groups) {
		layout.groups.push({ title: group.title, x: round(x) });
		for (let k = 0; k <= group.services.length; k++) {
			const end = k === 0 || k === group.services.length;
			layout.piers.push({ x: round(x + k * slip), width: end ? d.pier * 2 : d.pier });
		}
		for (const service of group.services) {
			const cx = round(x + slip / 2);
			const length = round(d.length * lengthFactor(service.name));
			layout.berths.push({
				id: service.id,
				name: service.name,
				status: service.status,
				problem: service.status === 'down' || service.status === 'degraded',
				cx,
				top: d.top,
				halfWidth,
				length,
				bow: d.bow,
				hull: hullPath(cx, d.top, halfWidth, length, d.bow)
			});
			x += slip;
		}
		x += d.gap;
	}
	return layout;
}
