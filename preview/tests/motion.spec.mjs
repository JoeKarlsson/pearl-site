// The collage moving (src/scripts/scrapbook.js, StickerSheet.astro), pinned to Joe's picks in DECISIONS.md:
// paste-up as pieces load in, then life at the edges, never more than 3 moving at once; the notebook's
// jewels pin with it and move only on a page turn; the typewriter types her hello; titles are stamped in;
// a sticker sheet visitors collage with. With reduced motion, nothing moves.
//
// Every test here runs on virtual time (fixtures.mjs): the page's timers, frames and animations only move when
// the test moves them, so a check never races the machine's speed ("they're so fucking flaky just because the
// computer slowed", Joe, 2026-12-14). Wait with page.until or page.advance, never with expect.poll or
// waitForTimeout: the page's time stands still while the test waits in real time.
import { test, expect, useVirtualTime, renderingStep } from './fixtures.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/client/', import.meta.url).pathname;
const sitemap = [...readFileSync(join(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);

test.beforeEach(async ({ page }) => {
  // every jewel sheet hop counted where it starts, so a test can tell a hop happened without catching it mid-air
  await page.addInitScript(() => {
    window.hops = 0;
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      if (this.matches('.nb > [data-stickers]')) window.hops++;
      return animate.apply(this, args);
    };
  });
  await useVirtualTime(page);
});

// scrapbook.js sets up on its first frame
const open = async (page, path) => {
  await page.goto(path, { waitUntil: 'networkidle' });
  await page.until(() => page.evaluate(() => document.documentElement.hasAttribute('data-scrap-ready')), 'scrapbook.js set up');
};
const desktopOnly = () => test.skip(!test.info().project.name.startsWith('desktop'), 'checks motion once');
const animating = (locator) => locator.evaluate((el) => el.getAnimations().length > 0);
const landed = (page, locator, message = 'landed') => page.until(async () => !(await animating(locator)), message);

// A margin piece that has pasted in and whose middle a click reaches (not off screen, not under a page),
// tagged so the test keeps reading that one piece while others move around it.
const pokeablePiece = async (page) => {
  await page.until(() => page.evaluate(() => {
    const hit = [...document.querySelectorAll('.scatter:not(.pinned) .piece:not(.wait) .deco')].find((el) => {
      if (el.closest('.piece').getAnimations().length) return false;
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      return x > 0 && x < innerWidth && y > 0 && y < innerHeight && document.elementFromPoint(x, y)?.closest('.deco') === el;
    });
    if (hit) hit.dataset.testPiece = '';
    return !!hit;
  }), 'a piece to poke');
  const piece = page.locator('[data-test-piece]');
  piece.poke = async () => { const r = await piece.boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); };
  return piece;
};
const angleOf = (locator) => locator.evaluate((el) => getComputedStyle(el).getPropertyValue('--r'));

// steps the page's time `ms` in 100 ms steps: the most pieces moving at once, and which pieces moved
const watchMoves = async (page, ms) => {
  let most = 0;
  const moved = new Set();
  for (let t = 0; t < ms; t += 100) {
    await page.advance(100);
    const now = await page.evaluate(() => [...document.querySelectorAll('[data-moving]')].map((el) => el.getAttribute('src') || el.className));
    most = Math.max(most, now.length);
    now.forEach((m) => moved.add(m));
  }
  return { most, moved: [...moved] };
};
const onScreenWaiting = (page) => page.locator('.scatter:not(.pinned) .piece').evaluateAll((els) => els
  .filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })
  .some((el) => el.classList.contains('wait')));

test('margin pieces paste in after load, then keep moving at the edges, 3 at most at once', async ({ page }) => {
  desktopOnly();
  await page.addInitScript(() => {
    window.pastedIn = 0;
    new MutationObserver((changes) => {
      for (const c of changes) if (c.oldValue?.split(' ').includes('wait') && !c.target.classList.contains('wait')) window.pastedIn++;
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  });
  await open(page, '/about');
  const { most, moved } = await watchMoves(page, 9000);
  expect(await page.evaluate(() => window.pastedIn), 'pieces waited off their marks, then pasted in').toBeGreaterThan(0);
  expect(await onScreenWaiting(page), 'every piece on screen has pasted in').toBe(false);
  expect(most, 'most moving at once').toBeLessThanOrEqual(3);
  expect(moved.length, 'pieces that moved').toBeGreaterThanOrEqual(3);
});

// The paste-in counts moves already under way, so it never makes 4 at once, and it carries on once they end
test('the paste-in counts moves already under way toward the 3 at once, and finishes once they end', async ({ page }) => {
  desktopOnly();
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    [...document.querySelectorAll('.deco')].slice(0, 2).forEach((el) => { el.dataset.moving = 'test'; });
  }));
  await open(page, '/about');
  const { most } = await watchMoves(page, 2000);
  expect(most, 'most moving at once').toBeLessThanOrEqual(3);
  await page.evaluate(() => document.querySelectorAll('[data-moving="test"]').forEach((el) => delete el.dataset.moving));
  await page.until(async () => !(await onScreenWaiting(page)), 'every piece on screen pastes in');
});

test('poking a margin piece sticks it back down at a new angle', async ({ page }) => {
  desktopOnly();
  await open(page, '/about');
  const piece = await pokeablePiece(page);
  const before = await angleOf(piece);
  await piece.poke();
  await page.until(async () => (await angleOf(piece)) !== before, 'turned');
});

// the margin pieces drawn and at rest (not mid-move, not waiting to paste in): each one's own box
const restingPieces = (page) => page.evaluate(() => [...document.querySelectorAll('.scatter:not(.pinned) .piece:not(.wait)')]
  .filter((el) => el.checkVisibility() && !el.getAnimations({ subtree: true }).length && !el.querySelector('[data-moving]'))
  .map((el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; }));

// "it's just kind of shuffling the same jewel over and over" (Joe, 2026-12-11): on a 1512px laptop the outer half
// of the margin pieces sat off the screen. Where the margin is wider than a piece every piece is on screen (narrower,
// they peek out from under the pages on purpose, so nothing below 1512) (fixed 2026-12-11, 69162dd)
test('on a laptop every margin piece at rest is on screen', async ({ page }) => {
  desktopOnly();
  for (const width of [1512, 1680]) {
    await page.setViewportSize({ width, height: 800 });
    await open(page, '/about');
<<<<<<< Updated upstream
    // scrolled through, each screen's pieces pasted in before the next (x doesn't change with scrolling). They paste in
    // one at a time at random gaps and wait while 3 things move, so a fixed pause per screen left a random number
    // still waiting, once few enough to fail the count on CI (2026-12-17)
||||||| Stash base
    // scrolled through, so every piece has pasted in (x doesn't change with scrolling)
=======
    // scrolled through, so every piece has pasted in (x doesn't change with scrolling). A piece joins the paste-in
    // queue from an IntersectionObserver, which reports on the browser's real rendering steps, not the fake clock:
    // without one before the next scroll, a screen (or pieces first observed during the advance) went unseen
>>>>>>> Stashed changes
    for (let y = 0; y < await page.evaluate(() => document.documentElement.scrollHeight); y += 600) {
      await page.evaluate((y) => scrollTo(0, y), y);
<<<<<<< Updated upstream
      await page.until(async () => !(await onScreenWaiting(page)), `the pieces at ${y}px paste in`);
||||||| Stash base
      await page.advance(800);
=======
      await page.advance(800);
      await renderingStep(page);
>>>>>>> Stashed changes
    }
    await page.advance(2000);
    const all = await restingPieces(page);
    expect(all.length, `${width}: margin pieces at rest`).toBeGreaterThan(10);
    expect(all.filter((p) => p.left < -1 || p.right > width + 1), `${width}: off the screen`).toEqual([]);
  }
});

// "some elements are still being cut off" (Joe, 2026-12-12): a piece that would be cut off at the page's end is
// hidden, and stays hidden when the window is resized, rather than coming back cut off (fixed 2026-12-12, 6e80c3d)
test('a margin piece hidden at the page\'s end stays hidden across resizes', async ({ page }) => {
  desktopOnly();
  await page.setViewportSize({ width: 1512, height: 800 });
  await open(page, '/about');
  // a piece whose top is above the end and whose corner reaches past it: hidden, it measures 0 wide, and judging it by
  // that width brought it back cut off on the next check
  const piece = page.locator('.scatter:not(.pinned) .piece:not(:has([data-drift]))').first();
  await piece.evaluate((el) => {
    const field = el.closest('.scatter');
    const colophon = document.querySelector('.colophon');
    const end = Math.min(field.clientHeight, colophon ? colophon.getBoundingClientRect().top - field.getBoundingClientRect().top : Infinity);
    el.style.top = `${end - parseFloat(el.style.width) * .3}px`;
  });
  for (const width of [1508, 1516, 1512]) {
    await page.setViewportSize({ width, height: 800 });
    // the page checks again from a ResizeObserver on the browser's own rendering step, not the fake clock; one observed
    // after it reports in that same step after it, so by then the check has run
    await page.evaluate(() => new Promise((done) => {
      const seen = new ResizeObserver(() => { seen.disconnect(); done(); });
      seen.observe(document.body);
    }));
    expect(await piece.getAttribute('class'), `hidden at ${width}px`).toMatch(/\bpast-end\b/);
  }
});

// A move that ends while the pointer still rests on the piece (its hover pose still playing) once left the piece
// flagged as moving for good, and with 3 such pieces the margin stood still (fixed 2026-12-10, b758804)
test('a piece that ends a move while pointed at stops counting as moving', async ({ page }) => {
  desktopOnly();
  await open(page, '/about');
  const piece = await pokeablePiece(page);
  // the move starts first (a poke cancels any hover pose already playing), then the pointer comes to rest on the
  // piece mid-move, so its hover pose is still holding when the move ends
  await piece.evaluate((el) => el.click());
  await page.until(() => piece.evaluate((el) => el.dataset.moving !== undefined), 'the move started');
  const r = await piece.boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.until(() => piece.evaluate((el) => el.dataset.moving === undefined), 'the piece let go of its moving flag', 3000);
});

// "I want all the Tchotchkis to be clickable so that they kind of rotate and move like the ones on the margins do"
test('poking a sticker on the page turns it, like a margin piece', async ({ page }) => {
  desktopOnly();
  await open(page, '/shop');
  const sticker = page.locator('.field .sticker').first();
  await sticker.scrollIntoViewIfNeeded();
  const before = await angleOf(sticker);
  const r = await sticker.boundingBox();
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
  await page.until(async () => (await angleOf(sticker)) !== before, 'turned');
});

test('a poke lands even while the piece is in the middle of a move', async ({ page }) => {
  desktopOnly();
  await open(page, '/about');
  const piece = await pokeablePiece(page);
  const before = await angleOf(piece);
  // an edge gesture as scrapbook.js plays one: a long added animation, flagged as moving
  await piece.evaluate((el) => { el.dataset.moving = ''; el.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(3deg)' }], { duration: 60_000, composite: 'add' }); });
  await piece.poke();
  await page.until(async () => (await angleOf(piece)) !== before, 'turned');
});

// "One system: the margin collage" (DECISIONS.md 2026-12-10): nothing scrolls past beside the pinned notebook
test('the margin collage steps aside beside the notebook', async ({ page }) => {
  desktopOnly();
  await open(page, '/');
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
  await open(page, '/about');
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
    await open(page, '/');
    await page.evaluate(() => { const b = document.querySelector('[data-book]'); scrollTo(0, b.getBoundingClientRect().top + scrollY + innerHeight * 0.3); });
    await page.until(() => page.locator('[data-book] .nb').evaluate((el) => Math.round(el.getBoundingClientRect().top) > 0), 'pinned');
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

const scrollIntoBook = (page, p) => page.locator('[data-book]').evaluate((b, p) => scrollTo(0, b.getBoundingClientRect().top + scrollY + p * (b.offsetHeight - innerHeight)), p);

test('the notebook\'s jewels hold still with it, and move only when a page turns', async ({ page }) => {
  desktopOnly();
  await open(page, '/');
  const jewels = page.locator('.scatter.pinned .deco');
  await page.until(() => jewels.first().isVisible(), 'its jewels shown');
  const boxes = () => jewels.evaluateAll((els) => els.map((el) => { const r = el.parentElement.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)}`; }));
  // between two turns the spread lies still: the jewels stay where they are on screen
  await scrollIntoBook(page, 0.02);
  await page.advance(50);
  const first = await boxes();
  await scrollIntoBook(page, 0.06);
  await page.advance(50);
  expect(await boxes(), 'pinned with the notebook').toEqual(first);
  // a page turns: one or two of them react
  await scrollIntoBook(page, 0.3);
  const { moved } = await watchMoves(page, 1500);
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
  await open(page, '/');
  await page.until(() => page.locator('.scatter.pinned .deco').first().isVisible(), 'its jewels shown');
  // three moves playing elsewhere, held once nothing else is moving (an edge move under way would make 4)
  await page.until(() => page.evaluate(() => {
    if (document.querySelector('[data-moving]')) return false;
    [...document.querySelectorAll('.desk img')].slice(0, 3).forEach((el) => { el.dataset.moving = 'held'; });
    return true;
  }), 'nothing moving');
  await scrollIntoBook(page, 0.3);
  const { most, moved } = await watchMoves(page, 1200);
  expect(most, `most moving at once (moved: ${moved.join(', ')})`).toBe(3);
});

const typewriter = (page) => page.locator('[data-typewriter] h1');
// the untyped rest of each line, or [] before typing starts (the typewriter makes them as it starts)
const untyped = (page) => page.evaluate(() => [...document.querySelectorAll('[data-typewriter] .untyped')].map((el) => el.textContent));

test('the typewriter types her hello on every visit, and screen readers get it whole', async ({ page }) => {
  desktopOnly();
  await page.goto('/');
  const h1 = typewriter(page);
  // typed and untyped together are always the whole line
  const hello = (await h1.textContent()).trim();
  expect(hello.length).toBeGreaterThan(3);
  await page.until(async () => { const rest = await untyped(page); return rest.length > 0 && rest.join('') !== '' && rest.join('') !== hello; }, 'typing');
  expect((await h1.textContent()).trim(), 'whole while typing').toBe(hello);
  await page.until(async () => { const rest = await untyped(page); return rest.length > 0 && rest.every((t) => t === ''); }, 'typed');
  expect((await h1.textContent()).trim()).toBe(hello);
  // and again on the next visit
  await page.reload({ waitUntil: 'networkidle' });
  await page.until(async () => (await untyped(page)).join('') !== '', 'types again');
  await page.until(async () => { const rest = await untyped(page); return rest.length > 0 && rest.every((t) => t === ''); }, 'typed again');
  expect((await h1.textContent()).trim()).toBe(hello);
});

// typing follows the clock: a page whose timers come late (a busy phone) still ends on time, catching up on
// the keys it owes. The clock jumps as a stalled page's would, firing each waiting timer once, late.
test('the typewriter finishes on time on a busy page', async ({ page }) => {
  desktopOnly();
  await page.goto('/');
  await page.clock.fastForward(700);
  expect(await untyped(page), 'still typing').not.toEqual(['', '']);
  await page.clock.fastForward(3300);
  await page.clock.runFor(1);
  expect(await untyped(page), 'all typed by 4 s').toEqual(['', '']);
});

test('titles are stamped in as they scroll into view, and one on screen at load is already there', async ({ page }) => {
  desktopOnly();
  await open(page, '/contact');
  // stamping a title the reader is already looking at would hold back the page's first finished paint
  await page.advance(500);
  await expect(page.locator('main h1')).not.toHaveClass(/stamped/);
  await open(page, '/about');
  const h2 = page.locator('main h2').last();
  await page.advance(500);
  await expect(h2).toHaveClass(/unstamped/);
  // not stamped yet, but a screen reader still finds it among the headings
  await expect(page.getByRole('heading', { name: await h2.textContent() })).toHaveCount(1);
  await h2.scrollIntoViewIfNeeded();
  await page.until(() => h2.evaluate((el) => /\bstamped\b/.test(el.className)), 'stamped');
  await page.until(() => h2.isVisible(), 'stamped title shows');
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
  await page.until(async () => (await page.locator('[data-book]').getAttribute('data-spread')) === String(k), `on spread ${k}`);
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
for (const [width, height] of [[1440, 900], [1280, 720], [1024, 700]]) {
  test(`the notebook's sticker sheet stays over the pages as they turn, hops onto each spread, and covers none of her words or pictures (${width}x${height})`, async ({ page }) => {
    desktopOnly();
    // Chromium covers the screen sizes; the Safari project is there for the engine, so one size will do
    test.skip(test.info().project.name === 'desktop-safari' && width !== 1440, 'one size in Safari');
    await page.setViewportSize({ width, height });
    await open(page, '/');
    const sheet = page.locator('.nb > [data-stickers]');
    await expect(sheet, 'lies over the pages').toHaveCount(1);
    const turns = await page.locator('[data-book] .leaf').count() - 1;
    for (let k = 0; k <= turns; k++) {
      const hops = await page.evaluate(() => window.hops);
      await toSpread(page, k);
      if (k > 0) await page.until(async () => (await page.evaluate(() => window.hops)) > hops, `spread ${k}: hops onto it`);
      await landed(page, sheet);
      const box = await sheet.boundingBox();
      expect(box.y + box.height, `spread ${k}: on screen`).toBeLessThanOrEqual(height);
      expect(await sheet.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), `spread ${k}: on top of the pages`).toBe(true);
      expect(await coveredUnderSheet(sheet), `spread ${k}: under the sheet`).toEqual([]);
    }
  });
}

test('clicking the notebook\'s sticker sheet keeps the spread you were reading, and the sheet hops as a page lands', async ({ page }) => {
  desktopOnly();
  await open(page, '/');
  // Joe: "If you're on a page that isn't the first page and you click on the sticker, it just flips back to the first one"
  await toSpread(page, 3);
  const sheet = page.locator('.nb > [data-stickers]');
  await landed(page, sheet);
  const button = await sheet.locator('button').first().boundingBox();
  const scrolled = await page.evaluate(() => scrollY);
  // a click picks it up; the next click, out on the red table, puts it down there
  await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
  await page.mouse.click(24, 420);
  await expect(page.locator('.stuck-layer img:not(.poof-bit)'), 'the clicks stuck a jewel').toHaveCount(1);
  await page.advance(100);
  expect(await page.evaluate(() => scrollY), 'the click scrolls nothing').toBe(scrolled);
  expect(await page.locator('[data-book]').getAttribute('data-spread'), 'stays on the spread you were reading').toBe('3');
  // it hops as a page lands
  const before = await page.evaluate(() => window.hops);
  await toSpread(page, 2);
  await page.until(async () => (await page.evaluate(() => window.hops)) > before, 'hops onto the new spread');
});

test('the sticker sheet: a jewel clicked off sticks behind the pages, a dragged one sticks where it\'s dropped, and both stay', async ({ page }) => {
  await open(page, '/');
  // Joe: on the corner of the about page of the notebook, not at the bottom of the page
  const sheet = page.locator('[data-book] [data-stickers]');
  await expect(sheet).toHaveCount(1);
  // Joe, on his iPhone: "very messy". A phone has no margin to collage in, so the sheet isn't there
  if (await phoneHidesSheet(page)) return;
  await sheet.scrollIntoViewIfNeeded();
  await landed(page, sheet);
  expect(await coveredUnderSheet(sheet), 'under the sheet').toEqual([]);
  const stuck = page.locator('.stuck-layer img:not(.poof-bit)');
  // Enter (or a screen reader), which can't point, puts it in the margin of what's on screen
  await sheet.locator('button').first().press('Enter');
  await expect(stuck).toHaveCount(1);
  // dragged onto the red table, at the screen's edge: it lands where it's dropped, behind the pages
  await dragTo(page, sheet.locator('button').nth(2), 6, 300);
  await expect(stuck).toHaveCount(2);
  // the pointer is still on it, so it's peeling up (the site's hover peel); let go of it first
  await page.mouse.move(700, 400);
  await landed(page, stuck.nth(1));
  const dropped = await stuck.nth(1).boundingBox();
  expect(Math.abs(dropped.x + dropped.width / 2 - 6), 'lands where dropped').toBeLessThan(8);
  expect(await stuck.first().evaluate((el) => getComputedStyle(el.parentElement).zIndex)).toBe('0');
  await open(page, '/');
  await expect(stuck, 'kept').toHaveCount(2);
});

test('a jewel kept from an earlier visit peels off when clicked', async ({ page }) => {
  await open(page, '/');
  const sheet = page.locator('[data-book] [data-stickers]');
  if (await phoneHidesSheet(page)) return;
  const stuck = page.locator('.stuck-layer img:not(.poof-bit)');
  await sheet.locator('button').first().press('Enter');
  await expect(stuck).toHaveCount(1);
  await open(page, '/');
  await expect(stuck, 'kept').toHaveCount(1);
  // sent to it: a clicked-off one lands at a random spot and can lie under another
  await stuck.first().dispatchEvent('click');
  // Joe: "I want it like a fun animation for it to kind of disappear ... Right now, it's just like vaporizes instantly":
  // it poofs, really fading (an opacity on an added move never did), with a burst of tiny copies, then goes
  const seen = () => page.evaluate(() => {
    const el = document.querySelector('.stuck-layer img:not(.poof-bit)');
    return { opacity: el ? Number(getComputedStyle(el).opacity) : null, bits: document.querySelectorAll('.poof-bit').length };
  });
  expect((await seen()).bits, 'a burst of tiny copies').toBeGreaterThan(3);
  await page.until(async () => { const { opacity } = await seen(); return opacity !== null && opacity < .6; }, 'fades as it poofs');
  await page.until(async () => (await page.locator('.stuck-layer img').count()) === 0, 'gone once poofed');
});

// Joe: "I want to be able to click it, hold it, and drag it to where I want ... now I'm just clicking and it goes somewhere
// random". Pressed, a jewel peels off the sheet under the pointer and follows it, and lands where it's let go; a click
// without a drag picks it up until the next click puts it down; Esc puts it back
test('a jewel peels off the sheet under the pointer: dragged, or carried after a click, it lands where you put it', async ({ page }) => {
  desktopOnly();
  await open(page, '/about');
  const sheet = page.locator('[data-stickers]');
  await sheet.scrollIntoViewIfNeeded();
  await landed(page, sheet);
  const stuck = page.locator('.stuck-layer img:not(.poof-bit)');
  // a bow, wider than it is tall: centred as a square, it was held and dropped off the pointer
  const button = sheet.locator('button[data-name^="bow-"]').first();
  const b = await button.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await expect(page.locator('.sticker-ghost'), 'peeled off, in hand').toHaveCount(1);
  await expect(button, 'its spot on the sheet left empty').toHaveClass(/peeled/);
  await page.mouse.move(40, 300, { steps: 8 });
  const held = await page.locator('.sticker-ghost').evaluate((el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  expect(Math.hypot(held[0] - 40, held[1] - 300), 'follows the pointer').toBeLessThan(4);
  await page.mouse.up();
  await expect(stuck).toHaveCount(1);
  await page.mouse.move(700, 5);
  await landed(page, stuck.first());
  const dropped = await stuck.first().boundingBox();
  expect(Math.hypot(dropped.x + dropped.width / 2 - 40, dropped.y + dropped.height / 2 - 300), 'lands where let go').toBeLessThan(8);
  // a click picks one up, and the next click puts it down there
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.move(60, 520, { steps: 4 });
  await expect(page.locator('.sticker-ghost'), 'carried').toHaveCount(1);
  await page.mouse.click(60, 520);
  await expect(stuck).toHaveCount(2);
  // Esc puts a carried one back
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.keyboard.press('Escape');
  await expect(page.locator('.sticker-ghost')).toHaveCount(0);
  await expect(button).not.toHaveClass(/peeled/);
  await expect(stuck).toHaveCount(2);
});

// a jewel the sheet puts in the margin is one you can see and click again, not one under a decoration
test('a jewel clicked off the sheet never lands under a decoration', async ({ page }) => {
  desktopOnly();
  await open(page, '/');
  if (await phoneHidesSheet(page)) return;
  await page.locator('[data-book] [data-stickers]').scrollIntoViewIfNeeded();
  // enough spots that, landing anywhere, a few would fall under the notebook's pinned collage
  const covered = await page.evaluate(() => {
    const button = document.querySelector('[data-book] [data-stickers] button');
    for (let i = 0; i < 120; i++) button.click();
    // where each comes to rest, not where it is on its flight in from the sheet
    document.querySelectorAll('.stuck-layer img').forEach((img) => img.getAnimations().forEach((a) => a.finish()));
    return [...document.querySelectorAll('.stuck-layer img')].filter((img) => {
      const r = img.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.deco');
    }).length;
  });
  expect(covered, 'jewels under a decoration').toBe(0);
});

// CI's 120 clicks found one under a decoration in 265 runs: 12 random spots can all be covered while some of the
// margin is clear. Here the left margin is covered and every roll picks it, so only the search finds the right.
test('a jewel clicked off the sheet finds the clear margin when every random spot is covered', async ({ page }) => {
  desktopOnly();
  await open(page, '/');
  if (await phoneHidesSheet(page)) return;
  await page.locator('[data-book] [data-stickers]').scrollIntoViewIfNeeded();
  const under = await page.evaluate(() => {
    const cover = Object.assign(document.createElement('div'), { className: 'deco' });
    cover.style.cssText = `position:fixed;left:0;top:0;bottom:0;width:${document.querySelector('main').getBoundingClientRect().left}px;z-index:2147483647`;
    document.body.append(cover);
    const random = Math.random;
    Math.random = () => 0.1;
    try { document.querySelector('[data-book] [data-stickers] button').click(); } finally { Math.random = random; }
    const r = [...document.querySelectorAll('.stuck-layer img')].at(-1).getBoundingClientRect();
    return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.deco');
  });
  expect(under, 'under a decoration').toBe(false);
});

// Joe: "I want you to be able to put it on a page, and then I want it to animate as that page like opens and closes"
test('a jewel dropped on a notebook page sticks on that page and turns with it', async ({ page }) => {
  desktopOnly();
  await open(page, '/');
  await toSpread(page, 0);
  await landed(page, page.locator('.nb > [data-stickers]'));
  // onto the right page: the front of the first leaf
  const leaf = page.locator('[data-book] .leaf').first();
  const r = await leaf.boundingBox();
  await dragTo(page, page.locator('.nb > [data-stickers] button').nth(1), r.x + r.width * .7, r.y + r.height * .2);
  const onPage = leaf.locator('.front .stuck-on');
  await expect(onPage, 'stuck on the page').toHaveCount(1);
  await page.until(() => onPage.isVisible(), 'shows on the page');
  // the pointer is still on it, so it's peeling up (the site's hover peel); let go of it first
  await page.mouse.move(5, 5);
  await landed(page, onPage);
  const spot = await onPage.boundingBox();
  expect(Math.abs(spot.x + spot.width / 2 - (r.x + r.width * .7)), 'lands where dropped').toBeLessThan(8);
  // the page turns over and takes it along
  await toSpread(page, 1);
  await page.until(() => onPage.isHidden(), 'turned away with its page');
  await toSpread(page, 0);
  await page.until(() => onPage.isVisible(), 'back with its page');
  await open(page, '/');
  await expect(leaf.locator('.front .stuck-on'), 'kept on that page').toHaveCount(1);
  await leaf.locator('.front .stuck-on').dispatchEvent('click');
  await page.until(async () => (await leaf.locator('.front .stuck-on').count()) === 0, 'peels off');
});

// "prefers-reduced-motion = fully still", on every page: nothing waits off its mark, nothing runs
for (const path of sitemap) {
  test(`${path}: with reduced motion nothing moves`, async ({ page }) => {
    desktopOnly();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path, { waitUntil: 'networkidle' });
    const { height, screen } = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, screen: innerHeight }));
    for (let y = 0; y < height; y += screen) {
      await page.evaluate((y) => scrollTo(0, y), y);
      await page.advance(32);
    }
    // past the margin's first move at 2.5 s
    await page.advance(3000);
    const moving = await page.evaluate(() => [
      ...document.getAnimations().map((a) => `animation on ${a.effect?.target?.className}`),
      ...[...document.querySelectorAll('.wait, .unstamped, .untyped, [data-moving]')].map((el) => `waiting or moving: ${el.className}`),
    ]);
    expect(moving).toEqual([]);
  });
}

// "yes, build the oracle and ship it": a card turns over to a piece of her art, whole, and a line from her syllabus.
// The first lies face down and turns over as you scroll to it, and the deck fans out and a picked card tumbles over,
// knocking the last one off (Joe's E1 and S1, 2026-12-16)
test('the oracle\'s first card turns over as you scroll to it, and a draw fans the deck and lands a new card', async ({ page }) => {
  await open(page, '/');
  const oracle = page.locator('[data-oracle]');
  const card = oracle.locator('.drawn');
  // every card is the same size (Joe: "they kind of like shift the page around if it's a different size"), so
  // nothing below moves on the first draw or any after it
  const belowTop = () => page.locator('.open-page, [data-typed]').first().evaluate((el) => el.getBoundingClientRect().top + scrollY);
  const below = await belowTop();
  const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  await expect(card).toHaveCount(1);
  if (!reduced) await expect(card, 'face down until it is on screen').not.toHaveClass(/\bup\b/);
  await oracle.locator('.spot').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.until(async () => /\bup\b/.test(await card.getAttribute('class')), 'turned over on arrival');
  await landed(page, card, 'set down');
  await expect.poll(() => oracle.locator('.oface img').evaluate((img) => img.naturalWidth), 'its picture loads').toBeGreaterThan(0);
  // one card on the table, still, no fan left behind
  const done = (message) => page.until(async () => (await card.count()) === 1 && (await oracle.locator('.fan').count()) === 0 && /\bup\b/.test(await card.getAttribute('class')) && !(await animating(card)), message);
  const face = oracle.locator('.oface');
  const first = await face.textContent();
  await oracle.locator('.deck').click();
  if (!reduced) await page.until(async () => (await oracle.locator('.fan').count()) === 7, 'the deck fans out');
  await done('drawn');
  expect(await face.textContent(), 'a new card').not.toBe(first);
  expect(await belowTop(), 'drawing a card moves nothing below').toBeCloseTo(below, 0);
  // her collage is shown whole, fitted into the card, never cropped
  await expect(face.locator('img')).toHaveCSS('object-fit', 'contain');
  await expect(face.locator('q')).not.toBeEmpty();
  await expect(face.locator('.src a')).toHaveAttribute('href', '/bibliography');
  for (let i = 0; i < 4; i++) {
    await expect(oracle.locator('.again')).toBeEnabled();
    await oracle.locator('.again').click();
    await done(`draw ${i + 2}`);
    expect(await belowTop(), `draw ${i + 2} moves nothing below`).toBeCloseTo(below, 0);
  }
});

// "I don't see it on the About page": the sheet is on /about too, on the hello page, over none of its words
test('the about page has the sticker sheet on its first page, covering no text, and it goes along to the next spread', async ({ page }) => {
  await open(page, '/about');
  const sheet = page.locator('[data-stickers]');
  await expect(sheet).toHaveCount(1);
  await expect(page.locator('.spread').first().locator('[data-stickers]')).toHaveCount(1);
  // Joe, on his iPhone: "very messy". A phone has no margin to collage in, so the sheet isn't there
  if (await phoneHidesSheet(page)) return;
  await sheet.scrollIntoViewIfNeeded();
  await page.until(() => sheet.isVisible(), 'sheet shows');
  expect(await coveredUnderSheet(sheet), 'under the sheet').toEqual([]);
  await sheet.locator('button').first().press('Enter');
  await expect(page.locator('.stuck-layer img')).toHaveCount(1);
  // Joe: it "disappears the second you go to the second page ... animate it, like going over to the new page"
  const second = page.locator('.spread').nth(1);
  await second.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY + el.offsetHeight / 2 - innerHeight / 2));
  await page.until(async () => (await second.locator('[data-stickers]').count()) === 1, 'went along to the next spread');
  await landed(page, sheet);
  expect(await sheet.evaluate((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }), 'sheet on screen').toBe(true);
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
  await page.until(async () => (await garden.locator('[data-stickers]').count()) === 1, 'went along to the garden');
  await landed(page, sheet);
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
    await open(page, '/');
    await page.evaluate(() => document.fonts.ready);
    await page.advance(100);
    expect(await page.evaluate(() => document.documentElement.hasAttribute('data-book-live')), `${width}x${height}`).toBe(pins);
    const more = page.getByRole('link', { name: 'more about me' }).first();
    await more.focus();
    await page.advance(100);
    await expect(more, `${width}x${height}: "more about me" on screen when tabbed to`).toBeInViewport({ ratio: 1 });
    if (!pins) continue;
    await page.evaluate(() => scrollTo(0, document.querySelector('.book').offsetTop + 40));
    await page.advance(100);
    const nb = await page.locator('.nb').boundingBox();
    expect(nb.y, `${width}x${height}: notebook top`).toBeGreaterThanOrEqual(0);
    expect(nb.y + nb.height, `${width}x${height}: notebook bottom`).toBeLessThanOrEqual(height);
  }
});

// Joe, 2026-12-15: "they like all clink in the same way. I need it to feel more random and different": the margin
// pieces pasting in on load each come in their own way, never two with the same poses
test('margin pieces paste in each their own way', async ({ page }) => {
  desktopOnly();
  await page.addInitScript(() => {
    window.pastes = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, ...rest) {
      if (this.matches?.('.scatter:not(.pinned) .piece') && Array.isArray(frames)) window.pastes.push(frames.map((f) => f.transform).join('|'));
      return animate.call(this, frames, ...rest);
    };
  });
  await open(page, '/about');
  await page.until(() => page.evaluate(() => window.pastes.length >= 4), 'four pieces pasted in');
  const pastes = await page.evaluate(() => window.pastes);
  expect(new Set(pastes).size, 'every paste-up its own poses').toBe(pastes.length);
  // and not only by distance: they start from different heights and sizes, not all straight in from the side
  const starts = pastes.map((p) => /translate\([-\d.]+px, ([-\d.]+)px\).*scale\(([\d.]+)/.exec(p.split('|')[0]).slice(1).join(' '));
  expect(new Set(starts).size, starts.join(', ')).toBe(pastes.length);
});
