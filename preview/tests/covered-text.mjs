// Finds text, and pieces of Pearl's work, that a decoration (sticker, cutout, tape, scatter piece,
// typewriter) sits on top of. Per screen, one pass, with hit-testing turned off for decorations, keeps the
// points where the target itself is the top thing (text on a notebook page that hasn't turned yet is under
// another page, not covered by a decoration); a second pass, with hit-testing turned on for decorations only,
// reports the ones a decoration sits on.
export const DECORATION = '.deco, .sticker, .scatter, .field, img.t, img.tape, .typewriter';
// Her pieces: series tiles and product photos. Tape may hold an edge, so only the inner 60% counts.
const WORK = '.tiles img, img.work';

// The decoration scans measure each screen at rest on the tests' fake clock, so call useVirtualTime (fixtures.mjs)
// before page.goto: on the real clock a slow machine measured titles mid-stamp and waits ran out (2026-12-17).

// text cut off at the screen's edge: html's overflow-x: clip hides it, so scrollWidth can't see it. A title being
// stamped in starts a little big and turned, so every animation that ends is jumped to its end first: no clock, no wait.
export const cutText = (page) =>
  page.evaluate(() => {
    for (const a of document.getAnimations()) if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish();
    const walker = document.createTreeWalker(document.querySelector('.wrap'), NodeFilter.SHOW_TEXT);
    const cut = [];
    for (let n; (n = walker.nextNode());) {
      // .sr-only text is for screen readers, clipped to nothing on screen, though its range still measures full width
      if (!n.textContent.trim() || n.parentElement.closest('[aria-hidden="true"], [hidden], dialog, .sr-only')) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.width && (r.right > innerWidth + 1 || r.left < -1)) cut.push(n.textContent.trim().slice(0, 40));
    }
    return [...new Set(cut)];
  });

export const coveredText = (page) => covered(page, 'text');
export const coveredWork = (page) => covered(page, 'work');

// one screen: the points where a target should be the top thing, then the ones a decoration sits on (runs in the page)
const screenCovered = ({ DECORATION, WORK, mode }) => {
  const onScreen = (r) => r.top >= 0 && r.bottom <= innerHeight;
  // [{ label, owner, x, y }]: points on the screen where a target should be the top thing
  const textPoints = () => {
    const points = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => n.data.trim() && !n.parentElement.closest(`[aria-hidden="true"], ${DECORATION}, script, style, dialog`)
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
    });
    for (let n; (n = walker.nextNode()); ) {
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        if (r.width < 4 || !onScreen(r)) continue;
        for (const fx of [0.2, 0.5, 0.8]) points.push({ label: n.data.trim().slice(0, 40), owner: n.parentElement, x: r.left + r.width * fx, y: r.top + r.height / 2 });
      }
    }
    return points;
  };
  const workPoints = () => [...document.querySelectorAll(WORK)].flatMap((img) => {
    const r = img.getBoundingClientRect();
    if (r.width < 4) return [];
    const label = img.currentSrc.split('/').pop();
    // a piece taller than the screen is checked in parts, a screen at a time
    return [0.2, 0.5, 0.8].flatMap((fx) => [0.2, 0.5, 0.8].map((fy) => ({ label, owner: img, x: r.left + r.width * fx, y: r.top + r.height * fy })))
      .filter((p) => p.y >= 0 && p.y <= innerHeight);
  });
  // the margin collage keeps moving at rest: its pieces are measured where their current moves end
  document.getAnimations().forEach((a) => a.finish());
  document.documentElement.classList.add('probe-under');
  const visible = (mode === 'text' ? textPoints() : workPoints()).filter(({ owner, x, y }) => {
    const hit = document.elementFromPoint(x, y);
    return hit && owner.contains(hit);
  });
  document.documentElement.classList.remove('probe-under');
  document.documentElement.classList.add('probe-decorations');
  const found = [];
  for (const { label, x, y } of visible) {
    const deco = document.elementFromPoint(x, y)?.closest(DECORATION);
    if (!deco) continue;
    found.push({ [mode]: label, by: deco.getAttribute('src')?.split('/').pop() || deco.className });
  }
  document.documentElement.classList.remove('probe-decorations');
  return found;
};

// a screen at a time down the page: a title stamped in as it scrolls into view starts big and turned (scrapbook.js),
// so each screen is measured once the page has come to rest
async function covered(page, mode) {
  await page.addStyleTag({ content: `html.probe-under :is(${DECORATION}), html.probe-under :is(${DECORATION}) * { pointer-events: none !important; }
    html.probe-decorations :is(${DECORATION}), html.probe-decorations :is(${DECORATION}) * { pointer-events: auto !important; }` });
  const { height, step } = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, step: innerHeight * 0.8 }));
  const found = new Map();
  for (let y = 0; y < height; y += step) {
    await page.evaluate((to) => scrollTo(0, to), y);
    await page.untilStill(`the page comes to rest scrolled to ${Math.round(y)}px`);
    for (const f of await page.evaluate(screenCovered, { DECORATION, WORK, mode })) found.set(`${f[mode]} | ${f.by}`, f);
  }
  await page.evaluate(() => scrollTo(0, 0));
  return [...found.values()];
}
