import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Plausible lives on Joe's server: answer its script locally so a test never depends on that server being up.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('https://plausible.joekarlsson.io/**', (route) => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await use(page);
  },
});
export { expect };

// the built site's files, where `astro build` writes what `cf deploy` uploads
export const dist = new URL('../.cloudflare/output/v1/workers/default/assets/', import.meta.url).pathname;

// Pearl edits these files in Tina, so a test that checks her words reads them here rather than copying them.
export const content = (name) => JSON.parse(readFileSync(new URL(`../src/content/${name}.json`, import.meta.url), 'utf8'));

// Waits for one of the browser's real rendering steps, which the fake clock doesn't drive: an IntersectionObserver's
// first callback comes after that step's scroll events and the page's own observers' callbacks.
export const renderingStep = (page) => page.evaluate(() => new Promise((done) => {
  const seen = new IntersectionObserver(() => { seen.disconnect(); done(); });
  seen.observe(document.documentElement);
}));

// Virtual time: the page's timers, frames, clock and animations all run on one fake clock that only the test
// moves, so a test sees the same page however fast the machine is. Playwright's clock fakes the timers, frames
// and Date; animations follow the document's own timeline in real time, so each one is held as it starts and
// stepped by the fake clock on every fake frame, then finished when its time is up (which settles `finished`).
// Call before page.goto.
const SLICE = 100;
export const useVirtualTime = async (page) => {
  // A page's scripts may wait for its first frame because by then its styles apply (WebKit runs deferred scripts
  // before them), so each page load gets a real rendering step before its fake frames begin. The clock fakes the
  // frame timer itself; an IntersectionObserver's first callback comes from the browser's own rendering step,
  // after style and layout, which a page still loading its stylesheets doesn't reach.
  let loaded = true;
  page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) loaded = false; });
  const firstFrames = async () => {
    if (loaded) return;
    await renderingStep(page);
    loaded = true;
  };
  // installed clocks keep running at the machine's pace until paused, which is the race this is here to end
  await page.clock.install({ time: new Date('2026-12-14T12:00:00-06:00') });
  await page.clock.pauseAt(new Date('2026-12-14T12:00:01-06:00'));
  await page.addInitScript(() => {
    const held = new Map(); // animation -> the fake time it started
    const hold = (a) => {
      if (held.has(a) || a.playState === 'finished' || a.playState === 'idle') return;
      held.set(a, performance.now() - (a.currentTime ?? 0));
      a.pause();
    };
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const a = animate.apply(this, args);
      hold(a);
      return a;
    };
    const step = () => {
      document.getAnimations().forEach(hold); // CSS transitions and animations start on their own
      const now = performance.now();
      for (const [a, start] of held) {
        if (a.playState === 'idle') { held.delete(a); continue; }
        const end = a.effect?.getComputedTiming().endTime ?? 0;
        const t = (now - start) * (a.playbackRate || 1);
        if (Number.isFinite(end) && t >= end) { held.delete(a); a.finish(); } else a.currentTime = t;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  // moves the fake clock `ms` in slices, handing the browser back between slices so it can lay out, paint and
  // tell its observers what scrolled into view. Frames still come every 16 ms inside a slice; each slice costs a
  // round trip that Linux Safari under load makes 50 ms, so slicing per frame ran 3 s of page time in 10 s.
  page.advance = async (ms) => {
    await firstFrames();
    for (let left = ms; left > 0; left -= SLICE) await page.clock.runFor(Math.min(SLICE, left));
  };
  // moves the fake clock until `check` (run here, in the test) is true, failing once `within` ms of the page's
  // time have passed: a slow machine takes longer to get there, but the page it sees is the same
  page.until = async (check, message, within = 10_000) => {
    await firstFrames();
    for (let waited = 0; ; waited += SLICE) {
      if (await check()) return;
      if (waited >= within) throw new Error(`${message}: not within ${within} ms of the page's time`);
      await page.clock.runFor(SLICE);
    }
  };
  // moves the fake clock until the page has come to rest: the scroll hasn't moved since the last look and no
  // animation is still going, but for the collage's own moves (the margin, the desk's jewels), which keep coming
  page.untilStill = async (message, within) => {
    let lastY;
    await page.until(async () => {
      const { y, moving } = await page.evaluate(() => ({
        y: scrollY,
        moving: document.getAnimations().some((a) => !a.effect?.target?.closest?.('.scatter, .deco') && a.playState !== 'finished' && a.playState !== 'idle'),
      }));
      const still = y === lastY && !moving;
      lastY = y;
      return still;
    }, message, within);
  };
};
