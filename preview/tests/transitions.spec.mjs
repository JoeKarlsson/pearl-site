// Page changes (transitions.css, scripts/transitions.js), pinned by DECISIONS.md 2026-12-13, option A.
import { test, expect } from '@playwright/test';

// Chromium skips page transitions ("ViewTransition opt-in disabled") under Playwright's request interception and its
// trace recording, so this file takes neither: Plausible is kept off Joe's server by pointing its host nowhere, in
// place of fixtures.mjs's page.route
test.use({ trace: 'off', launchOptions: { args: ['--host-resolver-rules=MAP plausible.joekarlsson.io 0.0.0.0'] } });
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'Chromium on the desktop, once'));

// "more animations and cool things kind of happening on the site to make it feel different without being too
// distracting" (Joe, 2026-12-13; option A): pages land like a sheet from the way you're going, the underline slides to
// the new link, and a shop photo grows into its product page and back
test('page changes land the way you go, and the shop photo grows into its page', async ({ page }) => {
  // each page change reports what animates once it has landed (a click while a page lands goes nowhere)
  const reports = [];
  page.on('console', (m) => { if (m.text().startsWith('vt ')) reports.push(JSON.parse(m.text().slice(3))); });
  await page.addInitScript(() => addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    e.viewTransition.ready.then(() => setTimeout(() => {
      const moving = document.getAnimations().map((a) => a.effect?.pseudoElement);
      const groups = moving.filter((p) => p?.includes('group'));
      // sections each pasted on their own move, not the whole page swung in (Joe, 2026-12-16)
      const pasted = new Set(moving.filter((p) => p?.startsWith('::view-transition-new(paste-'))).size;
      const types = [...e.viewTransition.types];
      e.viewTransition.finished.then(() => console.log(`vt ${JSON.stringify({ types, groups, pasted })}`));
    }));
  }));
  let read = 0;
  const seen = async () => {
    await expect.poll(() => reports.length).toBeGreaterThan(read);
    return reports[read++];
  };
  await page.goto('/about', { waitUntil: 'networkidle' });
  await page.click('.topnav a[href="/shop"]');
  let s = await seen();
  expect(s.types).toEqual(['forward']);
  expect(s.pasted).toBeGreaterThan(1);
  expect(s.groups).toEqual(expect.arrayContaining(['::view-transition-group(site-head)', '::view-transition-group(nav-mark)']));
  await page.locator('a.img-link[data-morph]').first().click();
  s = await seen();
  expect(s.groups).toContain('::view-transition-group(work-photo)');
  await page.goBack();
  s = await seen();
  expect(s.types).toEqual(['back']);
  expect(s.groups).toContain('::view-transition-group(work-photo)');
  await page.click('.topnav a[href="/about"]');
  expect((await seen()).types).toEqual(['back']);
});

test('with reduced motion, pages change without a transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => addEventListener('pagereveal', (e) => { sessionStorage.setItem('vt', String(!!e.viewTransition)); }));
  await page.goto('/about', { waitUntil: 'networkidle' });
  await page.click('.topnav a[href="/shop"]');
  await page.waitForURL('**/shop');
  expect(await page.evaluate(() => sessionStorage.getItem('vt'))).toBe('false');
});

// "I also like D and F" (Joe, 2026-12-13): "hold still" in the footer keeps the site still on every page, page changes
// included, until it's pressed again
test('hold still keeps the next page from moving, until it is pressed again', async ({ page }) => {
  // the old page skips its side, so the new one gets no transition at all (or one already skipped)
  await page.addInitScript(() => addEventListener('pagereveal', (e) => {
    sessionStorage.setItem('vt', e.viewTransition ? 'pending' : 'none');
    e.viewTransition?.ready.then(() => sessionStorage.setItem('vt', 'ran'), () => sessionStorage.setItem('vt', 'none'));
  }));
  await page.goto('/about', { waitUntil: 'networkidle' });
  const hold = page.getByRole('button', { name: 'hold still' });
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  await hold.click();
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => 'still' in document.documentElement.dataset)).toBe(true);
  await page.click('.topnav a[href="/shop"]');
  await page.waitForURL('**/shop');
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('vt'))).toBe('none');
  await hold.click();
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  await page.click('.topnav a[href="/about"]');
  await page.waitForURL('**/about');
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('vt'))).toBe('ran');
});

// a page change cut short (the browser skips it, or another script does) leaves its sections' paste-in waiting on a
// promise that rejects; that once surfaced as an unhandled error on every such page (fixed 2026-12-16, 0532c69)
test('a page change cut short raises no error', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.addInitScript(() => addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    e.viewTransition.skipTransition();
    sessionStorage.setItem('skipped', '1');
  }));
  await page.goto('/about', { waitUntil: 'networkidle' });
  await page.click('.topnav a[href="/shop"]');
  await page.waitForURL('**/shop');
  await page.waitForLoadState('networkidle');
  expect(await page.evaluate(() => sessionStorage.getItem('skipped')), 'the page change ran and was cut short').toBe('1');
  expect(errors).toEqual([]);
});
