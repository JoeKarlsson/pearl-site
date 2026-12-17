// What axe can't see: her pages read with a low-vision reader's spacing, by keyboard, and in Windows' high
// contrast mode. Hand-placed collage and fixed-size paper shapes are what these break.
import { test, expect, useVirtualTime } from './fixtures.mjs';
import { readFileSync } from 'node:fs';
import { coveredText, cutText } from './covered-text.mjs';
import { sectionsRunTogether } from './sections.mjs';

const dist = new URL('../dist/client/', import.meta.url).pathname;
const sitemap = [...readFileSync(`${dist}sitemap.xml`, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);

// WCAG 2.2 SC 1.4.12: nothing is lost with this spacing set by the reader
const READER_SPACING = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
  p { margin-bottom: 2em !important; }`;

// words a box with overflow hidden or clip cuts off (a collage picture poking past a notebook page is meant to)
const clippedText = (page) => page.evaluate(() => {
  const clipped = new Set();
  const walker = document.createTreeWalker(document.querySelector('.wrap'), NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    // .sr-only text is clipped on purpose: it's for screen readers, not the screen
    if (!n.data.trim() || n.parentElement.closest('[aria-hidden="true"], [hidden], dialog, .skip, .sr-only')) continue;
    let box = n.parentElement;
    while (box && !/hidden|clip/.test(getComputedStyle(box).overflow)) box = box.parentElement;
    if (!box) continue;
    const b = box.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      if (r.width && (r.bottom > b.bottom + 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.left < b.left - 1)) clipped.add(n.data.trim().slice(0, 40));
    }
  }
  return [...clipped];
});

for (const path of sitemap) {
  test(`${path}: reads whole with a reader's own text spacing`, async ({ page }, info) => {
    test.skip(!['desktop', 'phone'].includes(info.project.name), 'layout, desktop and phone');
    await page.goto(path, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: READER_SPACING });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sideways scroll').toBe(0);
    expect(await cutText(page), 'text past the screen edge').toEqual([]);
    expect(await clippedText(page), 'text cut off by its box').toEqual([]);
    expect(await coveredText(page), 'text under a decoration').toEqual([]);
  });

  test(`${path}: no section runs into the next, and no margin piece is cut off at the page's end`, async ({ page }, info) => {
    test.skip(!['desktop', 'phone'].includes(info.project.name), 'layout, desktop and phone');
    await page.goto(path, { waitUntil: 'networkidle' });
    expect(await sectionsRunTogether(page), 'sections overlapping').toEqual([]);
    // looked at where a reader sees it, at the page's end: a drifting piece's place depends on the scroll
    const cutPieces = await page.evaluate(async () => {
      scrollTo(0, document.documentElement.scrollHeight);
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      const field = document.querySelector('.scatter:not(.pinned)');
      const end = field.getBoundingClientRect().bottom;
      return [...field.querySelectorAll('.piece')].filter((el) => el.checkVisibility() && el.querySelector('img').getBoundingClientRect().bottom > end + 1).length;
    });
    expect(cutPieces, 'margin pieces cut off at the page end').toBe(0);
  });

  test(`${path}: every Tab stop shows its focus ring on screen, and Tab gets out the other end`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'a keyboard');
    // each stop waits for the page to come to rest (the notebook turns with the scroll, a piece lifts out as Tab
    // reaches it), about a second of the page's time at most; on the real clock ~50 of those on the home page ran
    // into the test's 30 s on a busy runner (2026-12-17), so the waits run on the fake clock
    await useVirtualTime(page);
    await page.goto(path, { waitUntil: 'networkidle' });
    const stops = await page.evaluate(() => document.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])').length);
    const seen = [];
    for (let i = 0; i <= stops; i++) {
      await page.keyboard.press('Tab');
      // focus scrolls the page and the notebook turns with the scroll: look once both have come to rest. The
      // collage's own moves (the margin, the desk's jewels) never carry a link, and keep coming.
      let lastY;
      await page.until(async () => {
        const { y, moving } = await page.evaluate(() => ({
          y: scrollY,
          moving: document.getAnimations().some((a) => !a.effect?.target?.closest?.('.scatter, .deco') && a.playState !== 'finished' && a.playState !== 'idle'),
        }));
        const still = y === lastY && !moving;
        lastY = y;
        return still;
      }, `${path}: the page comes to rest after Tab ${i + 1}`);
      const stop = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        el.dataset.stop ??= String(document.querySelectorAll('[data-stop]').length);
        const style = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return {
          id: el.dataset.stop,
          name: `${el.tagName.toLowerCase()} "${(el.innerText || el.getAttribute('aria-label') || el.getAttribute('href') || '').trim().slice(0, 30)}"`,
          ring: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
          onScreen: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
        };
      });
      // focus left the page past the last stop
      if (!stop) break;
      if (seen.includes(stop.id)) throw new Error(`${path}: Tab came back round to ${stop.name} without leaving the page`);
      seen.push(stop.id);
      expect.soft(stop.ring, `${stop.name}: focus ring`).toBe(true);
      expect.soft(stop.onScreen, `${stop.name}: scrolled into view`).toBe(true);
    }
  });

  // Windows' high contrast mode drops background colours and box shadows, so a control drawn by its fill alone
  // turns into loose text; a border set under @media (forced-colors: active) shows there and nowhere else
  test(`${path}: in high contrast mode every filled button keeps its edge`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'styles, once is enough');
    await page.goto(path, { waitUntil: 'networkidle' });
    // drawn as a button: words on a fill with room round them (a picture link keeps its picture there)
    const filled = await page.evaluate(() => [...document.querySelectorAll('button, a')].filter((el) => {
      const s = getComputedStyle(el);
      return s.backgroundColor !== 'rgba(0, 0, 0, 0)' && el.innerText.trim() && !el.querySelector('img, svg')
        && parseFloat(s.paddingLeft) >= 6 && parseFloat(s.paddingRight) >= 6;
    }).map((el) => { el.dataset.filled = ''; return el.innerText.trim().slice(0, 30); }));
    test.skip(filled.length === 0, 'no filled controls');
    await page.emulateMedia({ forcedColors: 'active' });
    const edgeless = await page.evaluate(() => [...document.querySelectorAll('[data-filled]')].filter((el) => {
      const s = getComputedStyle(el);
      return ['Top', 'Right', 'Bottom', 'Left'].every((side) => s[`border${side}Style`] === 'none' || parseFloat(s[`border${side}Width`]) === 0);
    }).map((el) => el.innerText.trim().slice(0, 30) || el.getAttribute('aria-label')));
    expect(edgeless).toEqual([]);
  });
}
