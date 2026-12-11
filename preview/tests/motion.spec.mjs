// The collage moving (src/scripts/scrapbook.js, StickerSheet.astro), pinned to Joe's picks in DECISIONS.md:
// paste-up as pieces load in, then life at the edges, never more than 3 moving at once; the notebook's
// jewels pin with it and move only on a page turn; the typewriter types her hello; titles are stamped in;
// a sticker sheet visitors collage with. With reduced motion, nothing moves.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const sitemap = [...readFileSync(join(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
// scrapbook.js sets up on the first frame, which a loaded machine can hold past the load event
const scriptReady = (page) => page.locator('html[data-scrap-ready]').waitFor({ state: 'attached' });
// A margin piece that has pasted in and whose middle a click reaches (not off screen, not under a page),
// tagged so the test keeps reading that one piece while others finish pasting in around it.
const pokeablePiece = async (page) => {
  await expect.poll(() => page.evaluate(() => {
    const hit = [...document.querySelectorAll('.scatter:not(.pinned) .piece:not(.wait) .deco')].find((el) => {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      return x > 0 && x < innerWidth && y > 0 && y < innerHeight && document.elementFromPoint(x, y)?.closest('.deco') === el;
    });
    if (hit) hit.dataset.testPiece = '';
    return !!hit;
  })).toBe(true);
  const piece = page.locator('[data-test-piece]');
  // the margin never holds still, so Playwright's wait for a stable element would never end: click its middle
  piece.poke = async () => { const r = await piece.boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); };
  return piece;
};
const desktopOnly = () => test.skip(!test.info().project.name.startsWith('desktop'), 'checks motion once');

// every 100 ms for `ms`: the most pieces moving at once, and which pieces moved
const watchMoves = (page, ms) => page.evaluate((ms) => new Promise((done) => {
  let most = 0;
  const moved = new Set();
  const t = setInterval(() => {
    const now = [...document.querySelectorAll('[data-moving]')];
    most = Math.max(most, now.length);
    now.forEach((el) => moved.add(el.getAttribute('src') || el.className));
    if ((ms -= 100) <= 0) { clearInterval(t); done({ most, moved: [...moved] }); }
  }, 100);
}), ms);

test('margin pieces paste in after load, then keep moving at the edges, 3 at most at once', async ({ page }) => {
  desktopOnly();
  await page.goto('/about');
  await scriptReady(page);
  const onScreen = () => page.locator('.scatter:not(.pinned) .piece').evaluateAll((els) => els
    .filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })
    .map((el) => el.classList.contains('wait')));
  expect((await onScreen()).some(Boolean), 'pieces wait off their marks at load').toBe(true);
  const { most, moved } = await watchMoves(page, 9000);
  expect(await onScreen(), 'every piece on screen has pasted in').not.toContain(true);
  expect(most, 'most moving at once').toBeLessThanOrEqual(3);
  expect(moved.length, 'pieces that moved').toBeGreaterThanOrEqual(3);
});

test('poking a margin piece sticks it back down at a new angle', async ({ page }) => {
  desktopOnly();
  await page.goto('/about', { waitUntil: 'networkidle' });
  await scriptReady(page);
  const piece = await pokeablePiece(page);
  const angle = () => piece.evaluate((el) => getComputedStyle(el).getPropertyValue('--r'));
  const before = await angle();
  await piece.poke();
  await expect.poll(angle).not.toBe(before);
});

test('a poke lands even while the piece is in the middle of a move', async ({ page }) => {
  desktopOnly();
  await page.goto('/about', { waitUntil: 'networkidle' });
  await scriptReady(page);
  const piece = await pokeablePiece(page);
  const angle = () => piece.evaluate((el) => getComputedStyle(el).getPropertyValue('--r'));
  const before = await angle();
  // an edge gesture as scrapbook.js plays one: a long added animation, flagged as moving
  await piece.evaluate((el) => { el.dataset.moving = ''; el.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(3deg)' }], { duration: 60_000, composite: 'add' }); });
  await piece.poke();
  await expect.poll(angle).not.toBe(before);
});

// "One system: the margin collage" (DECISIONS.md 2026-12-10): nothing scrolls past beside the pinned notebook
test('the margin collage steps aside beside the notebook', async ({ page }) => {
  desktopOnly();
  await page.goto('/', { waitUntil: 'networkidle' });
  const beside = await page.evaluate(() => {
    const book = document.querySelector('[data-book]').getBoundingClientRect();
    return [...document.querySelectorAll('.scatter:not(.pinned) .piece')]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > book.top && r.top < book.bottom; })
      .map((el) => el.style.visibility);
  });
  expect(beside.length).toBeGreaterThan(0);
  expect(beside.filter((v) => v !== 'hidden')).toEqual([]);
});

test('the notebook\'s jewels hold still with it, and move only when a page turns', async ({ page }) => {
  desktopOnly();
  await page.goto('/', { waitUntil: 'networkidle' });
  const jewels = page.locator('.scatter.pinned .deco');
  await expect(jewels.first()).toBeVisible();
  const book = page.locator('[data-book]');
  const scrollInto = (p) => book.evaluate((b, p) => scrollTo(0, b.getBoundingClientRect().top + scrollY + p * (b.offsetHeight - innerHeight)), p);
  // scrapbook.js places the book on the next frame after a scroll; two frames and it has
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const boxes = () => jewels.evaluateAll((els) => els.map((el) => { const r = el.parentElement.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)}`; }));
  // between two turns the spread lies still: the jewels stay where they are on screen
  await scrollInto(0.02);
  await frames();
  const first = await boxes();
  await scrollInto(0.06);
  await frames();
  expect(await boxes(), 'pinned with the notebook').toEqual(first);
  // a page turns: one or two of them react
  const watching = watchMoves(page, 1500);
  await scrollInto(0.3);
  const { moved } = await watching;
  expect(moved.length, 'jewels reacting to the turn').toBeGreaterThanOrEqual(1);
  // the margin collage still steps aside beside the notebook
  const besideBook = await page.locator('.scatter:not(.pinned) .piece').evaluateAll((els) => els.filter((el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden';
  }).length);
  expect(besideBook, 'scrolling margin pieces beside the pinned notebook').toBe(0);
});

test('the typewriter types her hello on every visit, and screen readers get it whole', async ({ page }) => {
  desktopOnly();
  await page.goto('/');
  const h1 = page.locator('[data-typewriter] h1');
  // typed and untyped together are always the whole line
  const hello = (await h1.textContent()).trim();
  expect(hello.length).toBeGreaterThan(3);
  await expect.poll(() => h1.locator('.untyped').textContent(), 'typing').not.toBe(hello);
  expect((await h1.textContent()).trim(), 'whole while typing').toBe(hello);
  await expect.poll(() => page.locator('[data-typewriter] .untyped').allTextContents(), { timeout: 6000 }).toEqual(['', '']);
  expect((await h1.textContent()).trim()).toBe(hello);
  // and again on the next visit
  await page.reload();
  await expect.poll(() => h1.locator('.untyped').textContent(), 'types again').not.toBe('');
});

test('titles are stamped in as they come into view', async ({ page }) => {
  desktopOnly();
  await page.goto('/about');
  const h2 = page.locator('main h2').last();
  await expect(h2).toHaveClass(/unstamped/);
  // not stamped yet, but a screen reader still finds it among the headings
  await expect(page.getByRole('heading', { name: await h2.textContent() })).toHaveCount(1);
  await h2.scrollIntoViewIfNeeded();
  await expect(h2).toHaveClass(/\bstamped/);
  await expect(h2).toBeVisible();
});

test('the sticker sheet: on the notebook\'s about page; a jewel sticks behind the pages, stays, and peels off', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  // Joe: on the corner of the about page of the notebook, not at the bottom of the page
  const sheet = page.locator('.home-about [data-stickers]');
  await expect(sheet).toHaveCount(1);
  await sheet.scrollIntoViewIfNeeded();
  // it covers none of the about page's words
  const overlaps = await sheet.evaluate((el) => {
    const s = el.getBoundingClientRect();
    return [...el.closest('.home-about').querySelectorAll('h2, p:not(.hint), a')].filter((t) => !el.contains(t)).map((t) => t.getBoundingClientRect())
      .filter((r) => r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top).length;
  });
  expect(overlaps, 'about text under the sheet').toBe(0);
  const stuck = page.locator('.stuck-layer img');
  // a click (or Enter, or a screen reader) puts it in the margin of what's on screen
  await sheet.locator('button').first().click();
  await expect(stuck).toHaveCount(1);
  // Playwright's mouse doesn't drag on WebKit's touch emulation; a finger drag is checked on a real iPhone (docs/launch.md)
  if (test.info().project.name === 'iphone') return;
  // dragged: it lands where it's dropped
  const from = await sheet.locator('button').nth(2).boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(40, 300, { steps: 6 });
  await page.mouse.up();
  await expect(stuck).toHaveCount(2);
  const dropped = await stuck.nth(1).boundingBox();
  expect(Math.abs(dropped.x + dropped.width / 2 - 40), 'lands where dropped').toBeLessThan(8);
  // behind the pages, like the margin collage
  expect(await stuck.first().evaluate((el) => getComputedStyle(el.parentElement).zIndex)).toBe('0');
  if (test.info().project.name === 'desktop') {
    // beside the pinned notebook it pins with it: the screen holds still while you scroll
    const pinned = page.locator('.stage > .stuck-layer img');
    await expect(pinned).toHaveCount(2);
    const at = () => pinned.first().evaluate((el) => Math.round(el.getBoundingClientRect().top));
    await expect.poll(() => pinned.first().evaluate((el) => el.getAnimations().length), 'pressed down').toBe(0);
    const before = await at();
    await page.mouse.wheel(0, 120);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    expect(await at(), 'holds still with the notebook').toBe(before);
  }
  await page.reload({ waitUntil: 'networkidle' });
  await expect(stuck, 'kept').toHaveCount(2);
  // on a phone it may be tucked mostly behind the page (it was put somewhere random in a narrow margin)
  await stuck.first().dispatchEvent('click');
  await expect(stuck).toHaveCount(1);
});

// "prefers-reduced-motion = fully still", on every page: nothing waits off its mark, nothing runs
for (const path of sitemap) {
  test(`${path}: with reduced motion nothing moves`, async ({ page }) => {
    desktopOnly();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) { scrollTo(0, y); await new Promise(requestAnimationFrame); }
    });
    await page.waitForTimeout(3000);
    const moving = await page.evaluate(() => [
      ...document.getAnimations().filter((a) => a.playState === 'running').map((a) => `running on ${a.effect?.target?.className}`),
      ...[...document.querySelectorAll('.wait, .unstamped, .untyped')].map((el) => `waiting: ${el.className}`),
    ]);
    expect(moving).toEqual([]);
  });
}

// "yes, build the oracle and ship it": a card turns over to one of her collages, whole, and a line from her syllabus
test('the oracle draw turns a card over to a collage and a quote, and draws again', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const oracle = page.locator('[data-oracle]');
  await oracle.locator('.deck').click();
  const below = await page.locator('.open-page, [data-typed]').first().evaluate((el) => el.getBoundingClientRect().top + scrollY);
  const face = oracle.locator('.oface');
  await expect(face).toBeVisible();
  await expect.poll(() => oracle.locator('.drawn').evaluate((el) => el.getAnimations().length), 'done turning').toBe(0);
  expect(await page.locator('.open-page, [data-typed]').first().evaluate((el) => el.getBoundingClientRect().top + scrollY), 'turning it over moves nothing below').toBe(below);
  const img = face.locator('img');
  // her collage is shown whole: the box keeps the picture's own shape
  expect(await img.evaluate((el) => Math.abs(el.clientWidth / el.clientHeight - el.naturalWidth / el.naturalHeight))).toBeLessThan(0.01);
  await expect(face.locator('q')).not.toBeEmpty();
  await expect(face.locator('.src a')).toHaveAttribute('href', '/bibliography');
  const first = await face.textContent();
  await oracle.locator('.again').click();
  await expect.poll(() => oracle.locator('.oface').textContent(), 'a new draw').not.toBe(first);
});

// "I don't see it on the About page": the sheet is on /about too, on the hello page, over none of its words
test('the about page has the sticker sheet on its first page, covering no text', async ({ page }) => {
  await page.goto('/about', { waitUntil: 'networkidle' });
  const sheet = page.locator('.spread.about .page [data-stickers]');
  await expect(sheet).toHaveCount(1);
  await sheet.scrollIntoViewIfNeeded();
  await expect(sheet).toBeVisible();
  const overlaps = await sheet.evaluate((el) => {
    const s = el.getBoundingClientRect();
    return [...el.closest('.page').querySelectorAll('h1, p')].filter((t) => !el.contains(t)).map((t) => t.getBoundingClientRect())
      .filter((r) => r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top).length;
  });
  expect(overlaps, 'text under the sheet').toBe(0);
  await sheet.locator('button').first().click();
  await expect(page.locator('.stuck-layer img')).toHaveCount(1);
});

// "put one in the lower right-hand corner on the homepage ... above the fold but out of the way and in the corner"
test('the home page has a small sticker sheet in the lower right corner of the first screen, clear of the desk', async ({ page }) => {
  desktopOnly();
  for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 1920, height: 1080 }, { width: 2560, height: 1400 }]) {
    await page.setViewportSize(size);
    await page.goto('/', { waitUntil: 'networkidle' });
    const sheet = page.locator('.desk .sticker-sheet.corner');
    const box = await sheet.boundingBox();
    expect(box, `shows at ${size.width}px`).not.toBeNull();
    expect(box.y + box.height, `above the fold at ${size.width}px`).toBeLessThanOrEqual(size.height);
    expect(box.x + box.width, `on screen at ${size.width}px`).toBeLessThanOrEqual(size.width);
    // right of the desk, and on a very wide screen still in the margin by the page, not off at the screen's edge
    const desk = await page.locator('.desk').boundingBox();
    expect(box.x, `right of the desk at ${size.width}px`).toBeGreaterThan(desk.x + desk.width * 0.85);
    expect(box.x + box.width - (desk.x + desk.width), `near the page at ${size.width}px`).toBeLessThanOrEqual(240);
    const onDesk = await sheet.evaluate((el) => {
      const s = el.getBoundingClientRect();
      return [...document.querySelectorAll('.desk .obj, .desk .machine')].map((o) => o.getBoundingClientRect())
        .filter((r) => r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top).length;
    });
    expect(onDesk, `desk things under it at ${size.width}px`).toBe(0);
  }
  await page.locator('.desk .sticker-sheet.corner button').first().click();
  await expect(page.locator('.stuck-layer img')).toHaveCount(1);
});
