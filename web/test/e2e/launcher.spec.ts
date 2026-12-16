import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import {
	drawnColor,
	expect,
	expectTapTarget,
	SEARCH_ORIGIN,
	test,
	tiles,
	tokenColor
} from './fixture';
import { flip, refresh } from './upstream';

/** The launcher. Everything here is what a phone does with it in the first ten seconds. */
test.beforeEach(async ({ visit }) => {
	await visit('/');
});

test('renders both fixture sections and every service', async ({ page }) => {
	await expect(page.getByRole('heading', { name: 'Media' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Development' })).toBeVisible();
	await expect(tiles(page)).toHaveCount(4);
	// Scoped to the shelf: the harbour draws the same names under its berths on a desktop.
	for (const name of ['Gitea', 'Jellyfin', 'Backup daemon', 'Metrics']) {
		await expect(tiles(page).getByText(name, { exact: true })).toBeVisible();
	}
	await expect(page.locator('.headline')).toHaveText('All 4 up.');
	await expect(page.getByText(/4 of 4 up/)).toBeVisible();
});

test('opens on the harbour, one ship docked for every service that is up', async ({ page }) => {
	const harbour = page.getByRole('img', { name: '4 of 4 services in their berths' });
	await expect(harbour).toBeVisible();
	await expect(harbour.locator('[data-shape="docked"]')).toHaveCount(4);
});

test('gives every tile and control a 44px tap target', async ({ page }) => {
	const boxes = await tiles(page).evaluateAll((elements) =>
		elements.map((element) => {
			const box = element.getBoundingClientRect();
			return { width: box.width, height: box.height };
		})
	);
	expect(boxes).toHaveLength(4);
	for (const box of boxes) {
		expect(box.height).toBeGreaterThanOrEqual(44);
		expect(box.width).toBeGreaterThanOrEqual(44);
	}

	for (const target of [
		page.getByRole('searchbox', { name: 'Search anything' }),
		page.getByRole('button', { name: 'Search the web' }),
		page.getByRole('link', { name: 'Control panel' })
	]) {
		await expectTapTarget(target);
	}
});

test('folds the harbour into a bar once it has scrolled away, on a phone', async ({
	page
}, info) => {
	test.skip(info.project.name !== 'phone', 'a desktop has no folded bar');
	// Four fixture services barely scroll a full-height phone, so the window is made shorter.
	await page.setViewportSize({ width: 390, height: 480 });
	const bar = page.locator('.bar');
	await expect(bar).not.toHaveClass(/folded/);

	await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
	await expect(bar).toHaveClass(/folded/);
	await expect(bar).toContainText('All 4 up');

	await page.evaluate(() => window.scrollTo(0, 0));
	await expect(bar).not.toHaveClass(/folded/);
});

test('does not scroll sideways', async ({ page }) => {
	expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
});

test('stays readable at 200% zoom on a phone', async ({ page }) => {
	// 200% zoom on a 390px phone leaves 195 CSS pixels to lay the page out in.
	await page.setViewportSize({ width: 195, height: 422 });
	expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
});

test('keeps every search button on one line once search is a single row', async ({ page }) => {
	// A real config has two buttons, the second with a longer label; the fixture has one, so the
	// response gains a second here rather than in the shared fixture.
	await page.route('**/api/status', async (route) => {
		const response = await route.fetch();
		const json = await response.json();
		json.search.buttons.push({
			label: 'Ask the assistant',
			url_template: `${SEARCH_ORIGIN}/?q={q}`
		});
		await route.fulfill({ response, json });
	});
	// 768px is where search becomes one row and the buttons are squeezed hardest; a label that wraps
	// there wraps on every desktop that is a little narrow.
	await page.setViewportSize({ width: 768, height: 900 });
	await page.reload();
	await expect(page.locator('form[role="search"] button')).toHaveCount(2);
	const lines = await page.locator('form[role="search"] button').evaluateAll((buttons) =>
		buttons.map((button) => {
			const range = document.createRange();
			range.selectNodeContents(button);
			const tops = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
			return { label: button.textContent?.trim(), lines: tops.size };
		})
	);
	expect(lines.length).toBeGreaterThan(0);
	for (const { label, lines: count } of lines) {
		expect(count, `"${label}" wraps`).toBe(1);
	}
});

test('search buttons stay disabled until there is something to search for', async ({ page }) => {
	const search = page.getByRole('searchbox', { name: 'Search anything' });
	const button = page.getByRole('button', { name: 'Search the web' });

	await expect(button).toBeDisabled();
	await search.fill('homelab');
	await expect(button).toBeEnabled();
	await search.fill('   ');
	await expect(button).toBeDisabled();
});

test('Enter submits the first button and lands on the search URL', async ({ page }) => {
	await page.route(`${SEARCH_ORIGIN}/**`, (route) =>
		route.fulfill({
			status: 200,
			contentType: 'text/html',
			body: '<!doctype html><title>search</title><p>results</p>'
		})
	);

	await page.getByRole('searchbox', { name: 'Search anything' }).fill('hello world');
	await page.getByRole('searchbox', { name: 'Search anything' }).press('Enter');

	await expect(page).toHaveURL(`${SEARCH_ORIGIN}/?q=hello%20world`);
});

test('tab reaches every control and each one shows its focus ring', async ({ page }) => {
	// A disabled button is not in the tab order, so the search button needs a query before it can be
	// reached. The field keeps the focus, so the walk starts at the next control and wraps around.
	await page.getByRole('searchbox', { name: 'Search anything' }).fill('homelab');

	const expected = await page.evaluate(
		() => document.querySelectorAll('a[href], button:not([disabled]), input:not([disabled])').length
	);
	expect(expected).toBe(5);

	const reached: string[] = [];
	// One extra press: the browser leaves the document between the last control and the first.
	for (let press = 0; press < expected + 1 && reached.length < expected; press++) {
		await page.keyboard.press('Tab');
		const focused = await page.evaluate(() => {
			const element = document.activeElement;
			if (element === null || element === document.body) return null;
			const style = getComputedStyle(element);
			return {
				name: element.getAttribute('aria-label') ?? element.textContent?.trim() ?? '',
				outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineOffset}`
			};
		});
		if (focused === null) continue;
		// 2px solid in the accent, offset 2px (docs/DESIGN.md "Accessibility and other constraints").
		expect(focused.outline, `the focus ring on ${focused.name}`).toBe('solid 2px 2px');
		if (!reached.includes(focused.name)) reached.push(focused.name);
	}

	expect(reached).toHaveLength(expected);
	for (const pattern of [
		/^Search anything$/,
		/^Search the web$/,
		/^Jellyfin/,
		/^Gitea/,
		/^Control panel/
	]) {
		expect(
			reached.some((name) => pattern.test(name)),
			`nothing matched ${pattern}`
		).toBe(true);
	}
});

test('has no accessibility violations', async ({ page }) => {
	const report = await new AxeBuilder({ page }).analyze();
	// TEMP DEBUG
	console.log(
		JSON.stringify(
			report.violations.map((violation) => ({
				id: violation.id,
				nodes: violation.nodes.map((node) => node.target)
			})),
			null,
			2
		)
	);
	expect(report.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
});

test('a service that goes down offers a way into its control row', async ({ run, page }) => {
	// The page is already open: no reload, because the poll loop noticing on its own is the
	// behaviour under test. One cycle is 20s, so the wait is deliberately generous.
	const tile = page.getByRole('link', { name: /^Gitea healthy/ });
	await expect(tile).toBeVisible();

	await flip(run, 'gitea', 'down');
	try {
		const down = page.getByRole('link', { name: /^Gitea down/ });
		await expect(down).toBeVisible({ timeout: 45_000 });
		await expect(down).toContainText('✕');
		await expect(down).toContainText('restart →');
		await expect(down).toHaveAttribute('href', '/control#gitea');

		// The harbour empties the berth and the headline names it, in the same poll.
		await expect(page.locator('.headline')).toHaveText('Gitea needs you.');
		const harbour = page.getByRole('img', { name: /services in their berths/ });
		await expect(harbour.locator('[data-berth="gitea"]')).toHaveAttribute('data-shape', 'empty');
		await expect(page.locator('a.alert')).toHaveAttribute('href', '/control#gitea');

		await down.click();
		await expect(page).toHaveURL(/\/control#gitea$/);
		const row = page.locator('li#gitea');
		await expect(row).toBeVisible();
		await expect(row).toHaveClass(/highlighted/);
	} finally {
		await flip(run, 'gitea', 'up');
		await refresh(run);
	}
});

test('keeps an old vital, and dims it instead of hiding it', async ({ page, visit }) => {
	// Five minutes of real waiting per vital would make this suite useless, so the browser's clock
	// moves instead: the value, its age and its dimming all come from that one clock (decision #76).
	// The clock has to be installed before the timers it drives exist, so the page is opened again.
	await page.clock.install({ time: new Date() });
	await visit('/');
	const vital = tiles(page).filter({ hasText: 'Metrics' }).locator('.vital');
	await expect(vital).toContainText('2 online');

	const fresh = await drawnColor(vital);
	await page.clock.fastForward('06:00');

	await expect(vital).toHaveClass(/vital-stale/);
	await expect(vital).toContainText('2 online · 6m ago');
	const old = await drawnColor(vital);
	expect(old).not.toBe(fresh);
	expect(old).toBe(await tokenColor(page, '--color-text-faint'));
});

/** How many pixels wider the document is than the window, at the current viewport. */
async function sidewaysOverflow(page: Page): Promise<number> {
	return page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
}
