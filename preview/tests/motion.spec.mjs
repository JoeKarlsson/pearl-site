// The collage moving (src/scripts/scrapbook.js, StickerSheet.astro), pinned to Joe's picks in DECISIONS.md:
// paste-up as pieces load in, then life at the edges, never more than 3 moving at once; the notebook's
// jewels pin with it and move only on a page turn; the typewriter types her hello; titles are stamped in;
// a sticker sheet visitors collage with. With reduced motion, nothing moves.
import { test, expect } from './fixtures.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/client/', import.meta.url).pathname;
const sitemap = [...readFileSync(join(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
// scrapbook.js sets up on the first frame, which a loaded machine can hold past the load event
const scriptReady = (page) => page.locator('html[data-scrap-ready]').waitFor({ state: 'attached' });
// A margin piece that has pasted in and whose middle a click reaches (not off screen, not under a page).
// Pasted in means its slide has ended, not only that it left .wait: the slide carries it up to 180px, and
// a busy machine can read its box mid-slide and click where it no longer is.
// It is tagged so the test keeps reading that one piece while others finish pasting in around it.
const pokeablePiece = async (page) => {
  await expect.poll(() => page.evaluate(() => {
    const hit = [...document.querySelectorAll('.scatter:not(.pinned) .piece:not(.wait) .deco')].find((el) => {
      if (el.closest('.piece').getAnimations().length) return false;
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
  const end = performance.now() + ms; // a deadline, not a tick count: a busy engine runs timers late
  const t = setInterval(() => {
    const now = [...document.querySelectorAll('[data-moving]')];
    most = Math.max(most, now.length);
    now.forEach((el) => moved.add(el.getAttribute('src') || el.className));
    if (performance.now() >= end) { clearInterval(t); done({ most, moved: [...moved] }); }
  }, 100);
}), ms);

test('margin pieces paste in after load, then keep moving at the edges, 3 at most at once', async ({ page }) => {
  desktopOnly();
  // count pieces leaving .wait as it happens: the paste-up starts 250ms after load, and a slow runner's goto
  // could return after the screen's pieces had all landed, so a look "at load" raced it
  await page.addInitScript(() => {
    window.pastedIn = 0;
    new MutationObserver((changes) => {
      for (const c of changes) if (c.oldValue?.split(' ').includes('wait') && !c.target.classList.contains('wait')) window.pastedIn++;
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  });
  await page.goto('/about');
  await scriptReady(page);
  const onScreen = () => page.locator('.scatter:not(.pinned) .piece').evaluateAll((els) => els
    .filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })
    .map((el) => el.classList.contains('wait')));
  const { most, moved } = await watchMoves(page, 9000);
  expect(await page.evaluate(() => window.pastedIn), 'pieces waited off their marks, then pasted in').toBeGreaterThan(0);
  expect(await onScreen(), 'every piece on screen has pasted in').not.toContain(true);
  expect(most, 'most moving at once').toBeLessThanOrEqual(3);
  expect(moved.length, 'pieces that moved').toBeGreaterThanOrEqual(3);
});

// A slow machine's paste-in still runs when the edges' first move starts: the 3 counts both
test('the paste-in counts moves already under way toward the 3 at once, and finishes once they end', async ({ page }) => {
  desktopOnly();
  // two moves under way before the paste-in starts (it starts 250ms after the script)
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    [...document.querySelectorAll('.deco')].slice(0, 2).forEach((el) => { el.dataset.moving = 'test'; });
  }));
  await page.goto('/about');
  await scriptReady(page);
  const { most } = await watchMoves(page, 2000);
  expect(most, 'most moving at once').toBeLessThanOrEqual(3);
  await page.evaluate(() => document.querySelectorAll('[data-moving="test"]').forEach((el) => delete el.dataset.moving));
  await expect.poll(() => page.locator('.scatter:not(.pinned) .piece').evaluateAll((els) => els
    .filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })
    .some((el) => el.classList.contains('wait'))), 'every piece on screen pastes in').toBe(false);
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

// "I want all the Tchotchkis to be clickable so that they kind of rotate and move like the ones on the margins do"
test('poking a sticker on the page turns it, like a margin piece', async ({ page }) => {
  desktopOnly();
  await page.goto('/shop', { waitUntil: 'networkidle' });
  await scriptReady(page);
  const sticker = page.locator('.field .sticker').first();
  await sticker.scrollIntoViewIfNeeded();
  const angle = () => sticker.evaluate((el) => getComputedStyle(el).getPropertyValue('--r'));
  const before = await angle();
  const r = await sticker.boundingBox();
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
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

// "footer cuts of margin images" (Joe, 2026-12-14): the footer's red covers the margin, so a piece crossing its top stays out
test('no margin piece is sliced by the footer', async ({ page }) => {
  desktopOnly();
  await page.setViewportSize({ width: 1130, height: 800 });
  await page.goto('/about', { waitUntil: 'networkidle' });
  await scriptReady(page);
  const sliced = await page.evaluate(() => {
    const foot = document.querySelector('.colophon').getBoundingClientRect().top;
    return [...document.querySelectorAll('.scatter:not(.pinned) .piece:not(.past-end) .deco')]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.top < foot && r.bottom > foot; })
      .map((el) => el.currentSrc);
  });
  expect(sliced).toEqual([]);
});

// "centered on the page", and jewels on both sides of it ("a bunch ... on the left and none on the right"), Joe 2026-12-14
test('the pinned notebook is centred on the screen with jewels on both sides', async ({ page }) => {
  desktopOnly();
  for (const [width, height] of [[1512, 800], [2020, 1355]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/', { waitUntil: 'networkidle' });
    await scriptReady(page);
    await page.evaluate(() => { const b = document.querySelector('[data-book]'); scrollTo(0, b.getBoundingClientRect().top + scrollY + innerHeight * 0.3); });
    await expect.poll(() => page.locator('[data-book] .nb').evaluate((el) => Math.round(el.getBoundingClientRect().top)), 'pinned').toBeGreaterThan(0);
    const { above, below, sides } = await page.evaluate(() => {
      const r = document.querySelector('[data-book] .nb').getBoundingClientRect();
      const sides = [...document.querySelectorAll('.scatter.pinned .piece')].map((p) => {
        const c = p.getBoundingClientRect();
        return [p.classList.contains('r') ? 'r' : 'l', c.left + c.width / 2 > innerWidth / 2 ? 'r' : 'l'];
      });
      return { above: r.top, below: innerHeight - r.bottom, sides };
    });
    expect(Math.abs(above - below), `${width}x${height}`).toBeLessThan(4);
    for (const [meant, landed] of sides) expect(landed, `${width}x${height}`).toBe(meant);
  }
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

test('the notebook\'s jewels skip their page-turn move while 3 other moves play', async ({ page }) => {
  desktopOnly();
  await page.goto('/', { waitUntil: 'networkidle' });
  await scriptReady(page);
  await expect(page.locator('.scatter.pinned .deco').first()).toBeVisible();
  // three moves playing elsewhere on the page, held once nothing else is moving (an edge move already under
  // way would make 4 before the page turns)
  await page.waitForFunction(() => {
    if (document.querySelector('[data-moving]')) return false;
    [...document.querySelectorAll('.desk img')].slice(0, 3).forEach((el) => { el.dataset.moving = 'held'; });
    return true;
  }, null, { polling: 'raf' });
  const book = page.locator('[data-book]');
  await book.evaluate((b) => scrollTo(0, b.getBoundingClientRect().top + scrollY + 0.3 * (b.offsetHeight - innerHeight)));
  const { most, moved } = await watchMoves(page, 1200);
  expect(most, `most moving at once (moved: ${moved.join(', ')})`).toBe(3);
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
  // and again on the next visit: only typing splits the line into typed and untyped, and the split stays once
  // it's done, so this holds however late the reload returns (on a slow runner the ~3 s of typing can be over
  // first; desktop Safari failed a check for text still untyped twice on 2026-12-11)
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(h1.locator('.untyped'), 'types again').toHaveCount(1);
  await expect.poll(() => h1.locator('.untyped').textContent(), { timeout: 6000 }).toBe('');
  expect((await h1.textContent()).trim()).toBe(hello);
});

// on a busy page timers fire late; typing follows the clock, so the hello still finishes near its 2.5 s
test('the typewriter finishes on time on a busy page', async ({ page }) => {
  desktopOnly();
  // the main thread is held 40 ms of every 50, so each timer waits for the hold to end
  await page.addInitScript(() => setInterval(() => { const end = performance.now() + 40; while (performance.now() < end); }, 50));
  await page.goto('/');
  const started = Date.now();
  await expect.poll(() => page.locator('[data-typewriter] .untyped').allTextContents(), { timeout: 15_000 }).toEqual(['', '']);
  expect(Date.now() - started).toBeLessThan(4500);
});

test('titles are stamped in as they scroll into view, and one on screen at load is already there', async ({ page }) => {
  desktopOnly();
  await page.goto('/contact');
  await scriptReady(page);
  // stamping a title the reader is already looking at would hold back the page's first finished paint
  await expect(page.locator('main h1')).not.toHaveClass(/stamped/);
  await page.goto('/about');
  const h2 = page.locator('main h2').last();
  await expect(h2).toHaveClass(/unstamped/);
  // not stamped yet, but a screen reader still finds it among the headings
  await expect(page.getByRole('heading', { name: await h2.textContent() })).toHaveCount(1);
  await h2.scrollIntoViewIfNeeded();
  await expect(h2).toHaveClass(/\bstamped/);
  await expect(h2).toBeVisible();
});

// Is any of her words or pictures under the sheet? Sampled across it, looking past it, so a page lying under
// another one doesn't count.
const coveredUnderSheet = (sheet) => sheet.evaluate((sh) => {
  const s = sh.getBoundingClientRect();
  const under = [];
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) {
    const x = s.left + s.width * (i + .5) / 7, y = s.top + s.height * (j + .5) / 4;
    const u = document.elementsFromPoint(x, y).find((el) => !sh.contains(el));
    if (!u?.closest('h1, h2, h3, p, li, blockquote, figure, picture, img, .taped, a') || u.closest('.deco, .stuck-on')) continue;
    under.push(`${u.tagName.toLowerCase()} ${(u.textContent || u.getAttribute('alt') || '').trim().slice(0, 30)}`);
  }
  return [...new Set(under)];
});
// scroll the pinned notebook to the still spread after `k` turns (scrapbook.js: each turn takes the middle 60% of its stretch)
const toSpread = async (page, k) => {
  await page.evaluate((k) => {
    const book = document.querySelector('[data-book]');
    const turns = book.querySelectorAll('.leaf').length - 1;
    const p = k === 0 ? 0 : Math.min((k + .1) / (turns * 1.08), 1);
    scrollTo(0, book.getBoundingClientRect().top + scrollY + p * (book.offsetHeight - innerHeight));
  }, k);
  await expect.poll(() => page.locator('[data-book]').getAttribute('data-spread')).toBe(String(k));
};
const dragTo = async (page, from, x, y) => {
  const r = await from.boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 6 });
  await page.mouse.up();
};

// On a phone the sheets and any stuck jewels are hidden; true there, after checking it
const phoneHidesSheet = async (page) => {
  if (test.info().project.name.startsWith('desktop')) return false;
  await expect(page.locator('[data-stickers]:visible, .stuck-layer:visible')).toHaveCount(0);
  return true;
};

// Joe: it "disappears the second you go to the second page ... animate it, like going over to the new page"
// One test per screen size: every spread waits out the sheet's 700ms hop, and three sizes in one test ran
// past the 30s test timeout on a busy CI runner
for (const [width, height] of [[1440, 900], [1280, 720], [1024, 700]]) {
  test(`the notebook's sticker sheet stays over the pages as they turn, hops onto each spread, and covers none of her words or pictures (${width}x${height})`, async ({ page }) => {
    desktopOnly();
    // Chromium covers the screen sizes; the Safari project is there for the engine, so one size will do
    test.skip(test.info().project.name === 'desktop-safari' && width !== 1440, 'one size in Safari');
    await page.setViewportSize({ width, height });
    await page.goto('/', { waitUntil: 'networkidle' });
    await scriptReady(page);
    const sheet = page.locator('.nb > [data-stickers]');
    await expect(sheet, 'lies over the pages').toHaveCount(1);
    const turns = await page.locator('[data-book] .leaf').count() - 1;
    for (let k = 0; k <= turns; k++) {
      await toSpread(page, k);
      await expect.poll(() => sheet.evaluate((el) => el.getAnimations().length), 'landed').toBe(0);
      const box = await sheet.boundingBox();
      expect(box.y + box.height, `spread ${k}: on screen`).toBeLessThanOrEqual(height);
      expect(await sheet.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), `spread ${k}: on top of the pages`).toBe(true);
      expect(await coveredUnderSheet(sheet), `spread ${k}: under the sheet`).toEqual([]);
    }
  });
}

test('clicking the notebook\'s sticker sheet keeps the spread you were reading, and the sheet hops as a page lands', async ({ page }) => {
  desktopOnly();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.stack ?? error.message));
  await page.goto('/', { waitUntil: 'networkidle' });
  await scriptReady(page);
  // Joe: "If you're on a page that isn't the first page and you click on the sticker, it just flips back to the first one"
  await toSpread(page, 3);
  // clicked where it has landed, with the mouse: a locator click on a sheet still hopping waits it out and
  // scrolls it into view first, which turns the page on its own
  const sheet = page.locator('.nb > [data-stickers]');
  await expect.poll(() => sheet.evaluate((el) => el.getAnimations().length), 'landed').toBe(0);
  const button = await sheet.locator('button').first().boundingBox();
  const scrolled = await page.evaluate(() => scrollY);
  await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
  await expect(page.locator('.stuck-layer img'), 'the click stuck a jewel').toHaveCount(1);
  // a scroll back would land on the next frames
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
  expect(await page.evaluate(() => scrollY), 'the click scrolls nothing').toBe(scrolled);
  expect(await page.locator('[data-book]').getAttribute('data-spread'), 'stays on the spread you were reading').toBe('3');
  // it hops as a page lands
  await toSpread(page, 1);
  await expect.poll(() => page.locator('.nb > [data-stickers]').evaluate((el) => el.getAnimations().length)).toBe(0);
  // watched every frame while the page turns: toSpread's polls can be half a second apart, longer than the hop
  // Each frame also logs the notebook's state, so a miss says why (CI Safari missed it on every run from 2026-12-14).
  await page.evaluate(() => {
    window.hopped = false;
    window.sheetLog = [];
    const watch = () => {
      const sheet = document.querySelector('[data-book] [data-stickers]');
      const root = document.documentElement;
      const state = `live=${root.hasAttribute('data-book-live')} fit=${root.style.getPropertyValue('--fit') || '-'} spread=${document.querySelector('[data-book]').dataset.spread} parent=${sheet?.parentElement?.className ?? 'none'} anims=${sheet?.getAnimations().length ?? '-'}`;
      if (window.sheetLog.at(-1) !== state) window.sheetLog.push(state);
      if (sheet?.parentElement?.matches('.nb') && sheet.getAnimations().length) window.hopped = true;
      else requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  await toSpread(page, 2);
  await expect.poll(() => page.evaluate(() => window.hopped), { message: 'hops onto the new spread' }).toBe(true).catch(async (error) => {
    const flags = await page.evaluate(() => `reduced=${matchMedia('(prefers-reduced-motion: reduce)').matches} still=${'still' in document.documentElement.dataset}`);
    throw new Error(`${error.message}\nnotebook states while turning:\n${(await page.evaluate(() => window.sheetLog)).join('\n')}\n${flags}\npage errors:\n${pageErrors.join('\n') || 'none'}`);
  });
});

test('the sticker sheet: a jewel clicked off sticks behind the pages, a dragged one sticks where it\'s dropped, and both stay', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await scriptReady(page);
  // Joe: on the corner of the about page of the notebook, not at the bottom of the page
  const sheet = page.locator('[data-book] [data-stickers]');
  await expect(sheet).toHaveCount(1);
  // Joe, on his iPhone: "very messy". A phone has no margin to collage in, so the sheet isn't there
  if (await phoneHidesSheet(page)) return;
  await sheet.scrollIntoViewIfNeeded();
  expect(await coveredUnderSheet(sheet), 'under the sheet').toEqual([]);
  const stuck = page.locator('.stuck-layer img');
  // a click (or Enter, or a screen reader) puts it in the margin of what's on screen
  await sheet.locator('button').first().click();
  await expect(stuck).toHaveCount(1);
  // dragged onto the red table, at the screen's edge: it lands where it's dropped, behind the pages
  await dragTo(page, sheet.locator('button').nth(2), 6, 300);
  await expect(stuck).toHaveCount(2);
  const dropped = await stuck.nth(1).boundingBox();
  expect(Math.abs(dropped.x + dropped.width / 2 - 6), 'lands where dropped').toBeLessThan(8);
  expect(await stuck.first().evaluate((el) => getComputedStyle(el.parentElement).zIndex)).toBe('0');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(stuck, 'kept').toHaveCount(2);
});

test('a jewel kept from an earlier visit peels off when clicked', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await scriptReady(page);
  const sheet = page.locator('[data-book] [data-stickers]');
  if (await phoneHidesSheet(page)) return;
  const stuck = page.locator('.stuck-layer img');
  await sheet.locator('button').first().click();
  await expect(stuck).toHaveCount(1);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(stuck, 'kept').toHaveCount(1);
  // sent to it: a clicked-off one lands at a random spot and can lie under another
  await stuck.first().dispatchEvent('click');
  // Joe: "it's supposed to do a little animation, but sometimes they just disappear": it peels off, then goes
  expect(await stuck.first().evaluate((el) => el.getAnimations().length), 'peels before it goes').toBe(1);
  await expect(stuck).toHaveCount(0);
});

// a jewel the sheet puts in the margin is one you can see and click again, not one under a decoration
test('a jewel clicked off the sheet never lands under a decoration', async ({ page }) => {
  desktopOnly();
  await page.goto('/', { waitUntil: 'networkidle' });
  await scriptReady(page);
  if (await phoneHidesSheet(page)) return;
  await page.locator('[data-book] [data-stickers]').scrollIntoViewIfNeeded();
  // enough spots that, landing anywhere, a few would fall under the notebook's pinned collage
  const covered = await page.evaluate(() => {
    const button = document.querySelector('[data-book] [data-stickers] button');
    for (let i = 0; i < 120; i++) button.click();
    return [...document.querySelectorAll('.stuck-layer img')].filter((img) => {
      const r = img.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.deco');
    }).length;
  });
  expect(covered, 'jewels under a decoration').toBe(0);
});

// Joe: "I want you to be able to put it on a page, and then I want it to animate as that page like opens and closes"
test('a jewel dropped on a notebook page sticks on that page and turns with it', async ({ page }) => {
  desktopOnly();
  await page.goto('/', { waitUntil: 'networkidle' });
  await scriptReady(page);
  await toSpread(page, 0);
  // onto the right page: the front of the first leaf
  const leaf = page.locator('[data-book] .leaf').first();
  const r = await leaf.boundingBox();
  await dragTo(page, page.locator('.nb > [data-stickers] button').nth(1), r.x + r.width * .7, r.y + r.height * .2);
  const onPage = leaf.locator('.front .stuck-on');
  await expect(onPage, 'stuck on the page').toHaveCount(1);
  await expect(onPage).toBeVisible();
  const spot = await onPage.boundingBox();
  expect(Math.abs(spot.x + spot.width / 2 - (r.x + r.width * .7)), 'lands where dropped').toBeLessThan(8);
  // the page turns over and takes it along
  await toSpread(page, 1);
  await expect(onPage, 'turned away with its page').toBeHidden();
  await toSpread(page, 0);
  await expect(onPage, 'back with its page').toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(leaf.locator('.front .stuck-on'), 'kept on that page').toHaveCount(1);
  await leaf.locator('.front .stuck-on').dispatchEvent('click');
  await expect(leaf.locator('.front .stuck-on'), 'peels off').toHaveCount(0);
});

// "prefers-reduced-motion = fully still", on every page: nothing waits off its mark, nothing runs
for (const path of sitemap) {
  test(`${path}: with reduced motion nothing moves`, async ({ page }) => {
    desktopOnly();
    // the page's timers run on a fake clock, so its first 3 s (past the margin's first move at 2.5 s) pass at once
    await page.clock.install();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path, { waitUntil: 'networkidle' });
    const { height, screen } = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, screen: innerHeight }));
    for (let y = 0; y < height; y += screen) {
      await page.evaluate((y) => scrollTo(0, y), y);
      // a real frame, for the observers that see what scrolled into view (the fake clock holds requestAnimationFrame)
      await page.waitForTimeout(20);
      await page.clock.runFor(20);
    }
    await page.clock.runFor(3000);
    const moving = await page.evaluate(() => [
      ...document.getAnimations().filter((a) => a.playState === 'running').map((a) => `running on ${a.effect?.target?.className}`),
      ...[...document.querySelectorAll('.wait, .unstamped, .untyped')].map((el) => `waiting: ${el.className}`),
    ]);
    expect(moving).toEqual([]);
  });
}

// "yes, build the oracle and ship it": a card turns over to a piece of her art, whole, and a line from her syllabus
test('the oracle draw turns a card over to a piece of her art and a quote, and draws again', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const oracle = page.locator('[data-oracle]');
  // every card is the same size (Joe: "they kind of like shift the page around if it's a different size"), so
  // nothing below moves on the first draw or any after it
  const belowTop = () => page.locator('.open-page, [data-typed]').first().evaluate((el) => el.getBoundingClientRect().top + scrollY);
  const below = await belowTop();
  // one already lies face up, unmoving, before any draw (Joe, 2026-12-14)
  await oracle.scrollIntoViewIfNeeded();
  await expect(oracle.locator('.oface')).toBeVisible();
  await expect.poll(() => oracle.locator('.oface img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  expect(await oracle.locator('.drawn').evaluate((el) => el.getAnimations().length)).toBe(0);
  await oracle.locator('.deck').click();
  // WebKit lays out in 1/64 px steps and can re-round a line by a few of them: under half a pixel is no shift
  const face = oracle.locator('.oface');
  await expect(face).toBeVisible();
  await expect.poll(() => oracle.locator('.drawn').evaluate((el) => el.getAnimations().length), 'done turning').toBe(0);
  expect(await belowTop(), 'drawing a card moves nothing below').toBeCloseTo(below, 0);
  // her collage is shown whole, fitted into the card, never cropped
  await expect(face.locator('img')).toHaveCSS('object-fit', 'contain');
  await expect(face.locator('q')).not.toBeEmpty();
  await expect(face.locator('.src a')).toHaveAttribute('href', '/bibliography');
  const first = await face.textContent();
  await oracle.locator('.again').click();
  await expect.poll(() => oracle.locator('.oface').textContent(), 'a new draw').not.toBe(first);
  for (let i = 0; i < 4; i++) {
    await expect(oracle.locator('.again')).toBeEnabled();
    await oracle.locator('.again').click();
    await expect.poll(() => oracle.locator('.drawn').evaluate((el) => el.getAnimations().length), 'done turning').toBe(0);
    expect(await belowTop(), `draw ${i + 3} moves nothing below`).toBeCloseTo(below, 0);
  }
});

// "I don't see it on the About page": the sheet is on /about too, on the hello page, over none of its words
test('the about page has the sticker sheet on its first page, covering no text, and it goes along to the next spread', async ({ page }) => {
  await page.goto('/about', { waitUntil: 'networkidle' });
  await scriptReady(page);
  const sheet = page.locator('[data-stickers]');
  await expect(sheet).toHaveCount(1);
  await expect(page.locator('.spread').first().locator('[data-stickers]')).toHaveCount(1);
  // Joe, on his iPhone: "very messy". A phone has no margin to collage in, so the sheet isn't there
  if (await phoneHidesSheet(page)) return;
  await sheet.scrollIntoViewIfNeeded();
  await expect(sheet).toBeVisible();
  expect(await coveredUnderSheet(sheet), 'under the sheet').toEqual([]);
  await sheet.locator('button').first().click();
  await expect(page.locator('.stuck-layer img')).toHaveCount(1);
  // Joe: it "disappears the second you go to the second page ... animate it, like going over to the new page"
  const second = page.locator('.spread').nth(1);
  await second.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY + el.offsetHeight / 2 - innerHeight / 2));
  await expect(second.locator('[data-stickers]'), 'went along to the next spread').toHaveCount(1);
  await expect.poll(() => sheet.evaluate((el) => el.getAnimations().length), 'landed').toBe(0);
  await expect(sheet).toBeInViewport();
  expect(await coveredUnderSheet(sheet), 'under the sheet on the next spread').toEqual([]);
  // dropped on a page, a jewel sticks on that page
  const target = second.locator('.page').last();
  const r = await target.boundingBox();
  await dragTo(page, sheet.locator('button').nth(3), r.x + r.width * .8, r.y + 40);
  await expect(target.locator('.stuck-on')).toHaveCount(1);
  // the digital garden is taller than the screen: reading its middle, the sheet's seat at its foot is still
  // below the screen, and it must still land clear of her cards (it landed on the last one, 2026-12-10)
  const garden = page.locator('#garden');
  await garden.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY + el.offsetHeight / 2 - innerHeight / 2));
  await expect(garden.locator('[data-stickers]'), 'went along to the garden').toHaveCount(1);
  await expect.poll(() => sheet.evaluate((el) => el.getAnimations().length), 'landed').toBe(0);
  await sheet.scrollIntoViewIfNeeded();
  expect(await coveredUnderSheet(sheet), 'under the sheet by the garden').toEqual([]);
});

// "Can remove the sticker from the hero part at the top" (Joe, 2026-12-10): the desk has no sticker sheet
test('the home desk has no sticker sheet', async ({ page }) => {
  desktopOnly();
  await page.goto('/');
  await expect(page.locator('.desk .sticker-sheet')).toHaveCount(0);
});

// the accessibility pass (2026-12-14, WCAG 1.4.10): a pinned notebook taller than the screen hid its lower lines and
// links below the screen's edge; it pins only where all of it fits, and lies flat to scroll where it can't
test('the home notebook pins only where the whole of it fits on the screen', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'screen sizes set here');
  for (const [width, height, pins] of [[844, 390, false], [1024, 600, false], [1366, 768, true], [1512, 800, true]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => page.evaluate(() => document.documentElement.hasAttribute('data-book-live')), `${width}x${height}`).toBe(pins);
    const more = page.getByRole('link', { name: 'more about me' }).first();
    await more.focus();
    await expect(more, `${width}x${height}: "more about me" on screen when tabbed to`).toBeInViewport({ ratio: 1 });
    if (!pins) continue;
    await page.evaluate(() => scrollTo(0, document.querySelector('.book').offsetTop + 40));
    const nb = await page.locator('.nb').boundingBox();
    expect(nb.y, `${width}x${height}: notebook top`).toBeGreaterThanOrEqual(0);
    expect(nb.y + nb.height, `${width}x${height}: notebook bottom`).toBeLessThanOrEqual(height);
  }
});
