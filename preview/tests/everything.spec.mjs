// Round four (DECISIONS.md 2026-12-13, "o, p, t"): everything on one page (P), her piece menu (T), and her name's
// o's as pearls (O).
import { readFileSync } from 'node:fs';
import { test, expect, useVirtualTime, renderingStep } from './fixtures.mjs';

const { name: herName } = JSON.parse(readFileSync(new URL('../src/content/settings/site.json', import.meta.url)));

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'Chromium on the desktop, once'));

// P, then the mood board (DECISIONS.md 2026-12-15, A3): every piece on one board with her things among them
test('everything shows every piece, lifts out the one pointed at, and opens it in the viewer', async ({ page }) => {
  await useVirtualTime(page);
  await page.goto('/work/everything', { waitUntil: 'networkidle' });
  const tiles = page.locator('[data-board] a');
  const count = await tiles.count();
  await expect(page.locator('.lede')).toHaveText(`${count} pieces, every series on one page`);
  // her things lie among the pieces, and jewels sit on the pictures' corners but never on her words
  await page.until(async () => (await page.locator('[data-board] .thing').count()) > 0, 'her things on the board');
  expect(await page.locator('[data-board] .jewel').count()).toBeGreaterThan(count / 5);
  await expect(page.locator('[data-board] li.words .jewel')).toHaveCount(0);
  // on screen first: scrolling sets a pointed-at piece down
  await tiles.nth(20).scrollIntoViewIfNeeded();
  await page.advance(100);
  await tiles.nth(20).hover();
  await expect(page.locator('.lift-label.on')).toContainText(await tiles.nth(20).getAttribute('data-caption'));
  await expect(tiles.nth(20).locator('..')).toHaveClass(/lifted/);
  await tiles.nth(20).click();
  await expect(page.locator('dialog.viewer .frames a')).toHaveCount(count);
  await expect(page.locator('dialog.viewer .frames a').nth(20)).toHaveAttribute('aria-current', 'true');
});

// a lifted piece keeps the offsets of the layout it was lifted in, so when the window changes width and the board is
// laid out again it is set down, not left floating where it used to be (fixed 2026-12-15, e4e8bbc)
test('a lifted piece is set down when the board is laid out again', async ({ page }) => {
  await useVirtualTime(page);
  await page.goto('/work/everything', { waitUntil: 'networkidle' });
  await page.until(async () => (await page.locator('[data-board].laid').count()) > 0, 'the board laid out');
  const tile = page.locator('[data-board] > li:not(.thing, .words, .more) a').nth(3);
  await tile.scrollIntoViewIfNeeded();
  await page.advance(100);
  // the scroll's own event comes on the browser's real rendering step, not the fake clock's frames, and the board sets
  // a lifted piece down on scroll: wait for one rendering step (an IntersectionObserver's first callback comes after
  // that step's scroll events) so it can't land after the pointer arrives
  await renderingStep(page);
  // a point on the picture that no jewel lying over it covers
  const pointer = await tile.evaluate((a) => {
    const r = a.getBoundingClientRect();
    for (let fy = .2; fy < .9; fy += .1) for (let fx = .2; fx < .9; fx += .1) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      if (a.contains(document.elementFromPoint(x, y))) return { x, y };
    }
    return null;
  });
  expect(pointer, 'an uncovered point on the picture').not.toBeNull();
  await page.mouse.move(pointer.x, pointer.y);
  await expect(tile.locator('..')).toHaveClass(/lifted/);
  await page.setViewportSize({ width: 1180, height: 800 });
  await page.advance(500);
  // the browser may lift whatever now lies under the resting pointer; nothing else stays lifted
  const strays = await page.evaluate(({ x, y }) => [...document.querySelectorAll('[data-board] > li.lifted')]
    .filter((li) => !li.contains(document.elementFromPoint(x, y))).length, pointer);
  expect(strays, 'pieces left lifted away from the pointer').toBe(0);
});

// a tile whose picture hasn't loaded has nothing to grow the viewer from: it just opens, instead of growing out of
// an empty box (fixed 2026-12-13, 8c8956a)
test('a series tile clicked before its picture loads opens the viewer without growing from it', async ({ page }) => {
  await useVirtualTime(page);
  await page.addInitScript(() => {
    window.grows = 0;
    const start = document.startViewTransition?.bind(document);
    if (start) document.startViewTransition = (...args) => { window.grows++; return start(...args); };
  });
  await page.route('**/kit/w/**', () => {}); // her pictures never arrive
  const { series } = JSON.parse(readFileSync(new URL('../src/content/work/work.json', import.meta.url)));
  await page.goto(`/work/${series[0].slug}`, { waitUntil: 'domcontentloaded' });
  await page.until(() => page.evaluate(() => document.documentElement.hasAttribute('data-scrap-ready')), 'scrapbook.js set up');
  const tile = page.locator('[data-gallery] a').first();
  expect(await tile.locator('img').evaluate((img) => img.complete && img.naturalWidth > 0), 'the tile is still loading').toBe(false);
  await tile.click();
  await page.until(() => page.locator('dialog.viewer').evaluate((d) => d.open), 'the viewer opened');
  expect(await page.evaluate(() => window.grows), 'view transitions started').toBe(0);
});

// Pearl: the pop-outs were distracting; scrolling moves nothing, and pointing lifts only the picture, with the site's lift
test('scrolling leaves the board still, and a pointed-at piece lifts a little without its jewel', async ({ page }) => {
  await useVirtualTime(page);
  await page.goto('/work/everything', { waitUntil: 'networkidle' });
  await page.mouse.wheel(0, 1400);
  await page.advance(500);
  const scaled = await page.locator('[data-board] > li').evaluateAll((lis) => lis.filter((li) => getComputedStyle(li).scale !== 'none' && getComputedStyle(li).scale !== '1').length);
  expect(scaled).toBe(0);
  const li = page.locator('[data-board] > li:not(.thing):has(.jewel)').nth(6);
  await li.scrollIntoViewIfNeeded();
  const jewel = li.locator('.jewel');
  const before = await jewel.boundingBox();
  await li.locator('a').hover();
  await expect(li).toHaveClass(/lifted/);
  // the site's one lift-off (DECISIONS.md 2026-12-15, A): the picture rises 8px over a shadow, no bigger
  const img = li.locator('a img');
  await page.until(async () => (await img.evaluate((el) => getComputedStyle(el).translate)) === '0px -8px', 'lifted 8px');
  expect(await img.evaluate((el) => getComputedStyle(el).filter)).toContain('drop-shadow');
  expect(await img.evaluate((el) => getComputedStyle(el).scale)).toBe('none');
  await expect(jewel).toBeVisible();
  expect(await jewel.boundingBox()).toEqual(before);
});

// T: "her own right-click menu"
test('right-clicking a piece opens her menu; its link opens that piece', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/work/everything', { waitUntil: 'networkidle' });
  const tile = page.locator('[data-board] a').nth(5);
  await tile.click({ button: 'right' });
  const menu = page.locator('[data-piece-menu]');
  await expect(menu.locator('[data-act]:visible')).toHaveText(['see the whole series', await tile.getAttribute('data-shop-label'), 'copy a link to it']);
  await expect(menu.locator('[data-act="series"]')).toHaveAttribute('href', await tile.getAttribute('data-series'));
  await menu.locator('[data-act="copy"]').click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(new URL(await tile.getAttribute('data-piece'), page.url()).href);
  await page.keyboard.press('Escape');
  await expect(tile).toBeFocused();
  await page.goto(link, { waitUntil: 'networkidle' });
  await expect(page.locator('dialog.viewer')).toHaveJSProperty('open', true);
  await expect(page.locator('dialog.viewer .frames a').nth(link.split('#')[1] - 1)).toHaveAttribute('aria-current', 'true');
});

// "only the items that are listed in the shop can be bought" (Joe, 2026-12-16): no "buy" on a piece; the way to the shop
// is the series' own (a shoot, a pet portrait), else her custom commission (Joe, 2026-12-16)
test('the piece menu sends a piece to its series\' shop link, or to the shop', async ({ page }) => {
  const menu = page.locator('[data-piece-menu] [data-act="shop"]');
  for (const [path, label, href] of [['/work/portraits', 'book a shoot', '/shop#shoots'], ['/work/collages', 'commission one like it', '/shop/custom-commission']]) {
    await page.goto(path, { waitUntil: 'networkidle' });
    await page.locator('[data-gallery] a').first().click({ button: 'right' });
    await expect(menu).toHaveText(label);
    await expect(menu).toHaveAttribute('href', href);
    await page.keyboard.press('Escape');
  }
});

// the facing page carries the piece menu's actions (Joe's pick "6b", DECISIONS.md 2026-12-17)
test('the facing page\'s actions act on the piece shown', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/work/portraits', { waitUntil: 'networkidle' });
  const tile = page.locator('[data-gallery] a').nth(1);
  await tile.click();
  const acts = page.locator('dialog.viewer .acts [data-act]');
  await expect(acts).toHaveText([await tile.getAttribute('data-shop-label'), 'copy a link to it']);
  await expect(acts.nth(0)).toHaveAttribute('href', await tile.getAttribute('data-shop'));
  await acts.nth(1).click();
  await expect(acts.nth(1)).toHaveText('link copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(await tile.getAttribute('data-piece'), page.url()).href);
});

test('a right-click on the open piece opens her menu inside the viewer, and arrow keys leave the piece alone meanwhile', async ({ page }) => {
  await page.goto('/work/collages', { waitUntil: 'networkidle' });
  await page.locator('[data-gallery] a').first().click();
  await page.locator('dialog.viewer .plate img').click({ button: 'right' });
  await expect(page.locator('dialog.viewer [data-piece-menu] [data-act="shop"]')).toBeFocused();
  // on its own series page there's no "see the whole series"
  await expect(page.locator('[data-piece-menu] [data-act="series"]')).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('dialog.viewer .frames a').first()).toHaveAttribute('aria-current', 'true');
});

// O: the o's in her name are pearls
test('the footer name reads as her name, with its o\'s drawn as pearls', async ({ page }) => {
  await page.goto('/about', { waitUntil: 'networkidle' });
  const name = page.locator('.colophon .name');
  // what a screen reader says: the whole name, not "M o nr o e" broken up by the pearls
  await expect(name).toMatchAriaSnapshot(`- paragraph: ${herName}`);
  // two different pearls, not the same one twice ("Use two different pearls", Joe, 2026-12-19)
  const pearls = name.locator('.o-piece img');
  await expect(pearls).toHaveCount(2);
  await expect(pearls.nth(0)).toHaveAttribute('src', /\/kit\/pearl\.webp$/);
  await expect(pearls.nth(1)).toHaveAttribute('src', /\/kit\/ref\/pearl-blob\.webp$/);
  for (const img of await pearls.all()) await expect.poll(() => img.evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
  // and a copy of it pastes as her name ("i want to copy this as plain text", Joe, 2026-12-14)
  const copied = await name.evaluate((el) => { getSelection().selectAllChildren(el); return getSelection().toString().replace(/\s+/g, ' ').trim(); });
  expect(copied).toBe(herName);
});

// Pearl: "clicking in the dark space around the image takes you back", the band beside a fitted picture included; the
// space round the spread is her red table now (DECISIONS.md 2026-12-17)
test('a click on the empty band beside the open picture or on the table closes the viewer, a click on the picture doesn\'t', async ({ page }) => {
  // where a click lands, not motion: with motion on, the page root takes clicks while the picture grows into the viewer
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/portraits', { waitUntil: 'networkidle' });
  await page.locator('[data-gallery] a').first().click();
  const img = page.locator('dialog.viewer .plate img');
  await expect(img).toHaveJSProperty('complete', true);
  const shown = await img.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const scale = Math.min(r.width / el.naturalWidth, r.height / el.naturalHeight);
    const w = el.naturalWidth * scale;
    const left = r.left + (r.width - w) * (parseFloat(getComputedStyle(el).objectPosition) / 100);
    return { left, w, top: r.top, height: r.height, boxLeft: r.left };
  });
  await page.mouse.click(shown.left + shown.w / 2, shown.top + shown.height / 2);
  await expect(page.locator('dialog.viewer')).toHaveAttribute('open', '');
  // the empty band of the plate's box, left of a portrait
  expect(shown.left - shown.boxLeft).toBeGreaterThan(20);
  await page.mouse.click((shown.boxLeft + shown.left) / 2, shown.top + shown.height - 30);
  await expect(page.locator('dialog.viewer')).not.toHaveAttribute('open', '');
  // the red table above the spread
  await page.locator('[data-gallery] a').first().click();
  await expect(page.locator('dialog.viewer')).toHaveAttribute('open', '');
  const spread = await page.locator('dialog.viewer .opening').boundingBox();
  await page.mouse.click(spread.x + spread.width / 2, spread.y - 8);
  await expect(page.locator('dialog.viewer')).not.toHaveAttribute('open', '');
});

// Joe: "I want to make sure we're consistent across the whole site on how that's working" (DECISIONS.md 2026-12-15)
test('every card on the site lifts off the same way, and loose collage peels up from a corner', async ({ page }) => {
  await useVirtualTime(page);
  const rest = async (part) => page.until(async () => (await part.evaluate((el) => el.getAnimations().length)) === 0, 'at rest');
  for (const [path, target, part] of [
    ['/work/collages', '.tiles a', 'img'],
    ['/work', '.cover-link.small', '.taped img:not(.t), img:not(.t)'],
    ['/shop', '.good', '.taped'],
    ['/', '.obj:has(.photo)', '.photo'],
  ]) {
    await page.goto(path, { waitUntil: 'networkidle' });
    await page.until(() => page.evaluate(() => document.documentElement.hasAttribute('data-scrap-ready')), 'scrapbook.js set up');
    const t = page.locator(target).first();
    await t.scrollIntoViewIfNeeded();
    await t.hover();
    const moved = t.locator(part).first();
    await page.until(async () => (await moved.evaluate((el) => getComputedStyle(el).translate)) === '0px -8px', `${path} ${target}: lifted 8px`);
    expect(await moved.evaluate((el) => getComputedStyle(el).filter), `${path}: shadow`).toContain('drop-shadow');
    await page.mouse.move(2, 2);
    await rest(moved);
  }
  await page.goto('/about', { waitUntil: 'networkidle' });
  await page.until(() => page.evaluate(() => document.documentElement.hasAttribute('data-scrap-ready')), 'scrapbook.js set up');
  const piece = page.locator('main .deco').first();
  await piece.scrollIntoViewIfNeeded();
  await piece.hover({ force: true });
  await page.until(async () => /matrix3d/.test(await piece.evaluate((el) => getComputedStyle(el).transform)), 'peeled up in 3D');
  // Joe: the margin peels looked like "low effort clones": each piece peels its own way
  const peels = new Set();
  const loose = (await page.locator('main .deco:visible, main .sticker:visible').all()).slice(0, 4);
  expect(loose.length).toBeGreaterThan(1);
  for (const el of loose) {
    await el.hover({ force: true });
    peels.add(await el.evaluate((d) => d.getAnimations().map((a) => a.effect.getKeyframes().at(-1).transform.replace(/translate\([^)]*\)$/, '')).join()));
  }
  expect(peels.size).toBe(loose.length);
});

// Joe, 2026-12-15: a piece on my work's everything board opens on my work, and Back closes it there
test('a piece on my work\'s board opens in the viewer on my work, and Back closes it without leaving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work', { waitUntil: 'networkidle' });
  // the way to everything is a page of the collage, its last piece (Joe: "It should be a part of the collage"), and a
  // keyboard or screen reader reaches it
  await expect(page.getByRole('link', { name: 'see all my art →' })).toHaveAttribute('href', '/work/everything');
  await page.locator('.everything-peek [data-board] > li:not(.thing, .more) > a').nth(4).click({ force: true });
  await expect(page.locator('dialog.viewer')).toHaveAttribute('open', '');
  expect(new URL(page.url()).pathname).toBe('/work');
  await page.locator('dialog.viewer .next').click();
  await page.goBack();
  await expect(page.locator('dialog.viewer')).not.toHaveAttribute('open', '');
  expect(new URL(page.url()).pathname).toBe('/work');
});

// Joe, 2026-12-15: "if I hover over Blackout Poems in the content section, it just shows me of a collage of the blackout poems"
test('pointing at a series in the contents shows a collage of just that series, the height of the list', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work', { waitUntil: 'networkidle' });
  await page.locator('a[data-peek-for="blackout-poems"]').hover();
  const shown = page.locator('[data-peek-board]:not([hidden])');
  await expect(shown).toHaveCount(1);
  await expect(shown).toHaveAttribute('data-peek-board', 'blackout-poems');
  const srcs = await shown.locator('[data-board] > li:not(.thing) img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src')));
  expect(srcs.length).toBeGreaterThan(0);
  expect(srcs.every((s) => s.includes('blackout-poems') || s.includes('self-shelf'))).toBe(true);
  const [box, wrap] = await page.evaluate(() => [document.querySelector('.peek').getBoundingClientRect().height, document.querySelector('[data-peek-board]:not([hidden]) .board-wrap').getBoundingClientRect().height]);
  expect(wrap / (box - 40)).toBeGreaterThan(0.75);
});

// Joe: "They're not disappearing correctly right now. It's just like kind of stacking over each other": skimming down
// the contents never shows two collages at once, and the one that stays is the line the pointer stopped on
test('skimming the contents swaps one collage at a time and lands on the last line', async ({ page }, info) => {
  test.skip(info.project.name.startsWith('phone') || info.project.name === 'iphone', 'phones show thumbs, not the collage');
  await useVirtualTime(page);
  await page.goto('/work');
  const lines = page.locator('a[data-peek-for]');
  const showing = () => page.locator('[data-peek-board]').evaluateAll((bs) => bs.filter((b) => !b.hidden && getComputedStyle(b).opacity !== '0').length);
  // a quick skim swaps nothing until the pointer rests; a slower one starts swaps that the next line interrupts
  for (const [i, pause] of [60, 60, 260, 260, 260].entries()) {
    await lines.nth(i + 1).hover();
    for (let t = 0; t < pause; t += 20) {
      await page.advance(20);
      expect(await showing()).toBeLessThanOrEqual(1);
    }
  }
  // tabbing swaps at once, so a quick run of tabs interrupts each fade part way
  for (const i of [6, 7, 8, 5]) {
    await lines.nth(i).focus();
    for (let t = 0; t < 60; t += 20) {
      await page.advance(20);
      expect(await showing()).toBeLessThanOrEqual(1);
    }
  }
  const last = await lines.nth(5).getAttribute('data-peek-for');
  await page.until(async () => (await page.locator(`[data-peek-board="${last}"]`).isVisible()) && (await showing()) === 1, 'landed on the last line');
});
