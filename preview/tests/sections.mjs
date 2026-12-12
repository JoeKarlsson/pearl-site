// Finds a page's sections running into each other: the header, each section of <main> and the footer are blocks, and
// what you see of one (its words, pictures, labels and paper) never lies over what you see of the next. Decorations
// may (they're checked against text in covered-text.mjs); the notebook pulled up over the desk's labels was the case
// that started it ("can you add more of a seperation here?", Joe, 2026-12-12).
import { DECORATION } from './covered-text.mjs';

export const sectionsRunTogether = (page) => page.evaluate((DECORATION) => {
  const blocks = [document.querySelector('.site-head'), ...document.querySelector('main').children, document.querySelector('.colophon')]
    .filter((el) => el && el.getClientRects().length);
  const seen = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !el.closest(DECORATION);
  const surfaces = (block) => {
    const rects = [];
    for (const el of block.querySelectorAll('*')) {
      if (!seen(el)) continue;
      const s = getComputedStyle(el);
      const painted = /^(img|svg|video|canvas|picture)$/i.test(el.tagName) || s.backgroundImage !== 'none'
        || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor);
      if (painted) rects.push(...el.getClientRects());
    }
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.data.trim() && seen(n.parentElement) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    for (let n; (n = walker.nextNode());) {
      const range = document.createRange();
      range.selectNodeContents(n);
      rects.push(...range.getClientRects());
    }
    return rects.filter((r) => r.width > 1 && r.height > 1);
  };
  const name = (el) => el.className?.toString().split(' ')[0] || el.tagName.toLowerCase();
  const all = blocks.map(surfaces);
  const found = [];
  for (let i = 0; i + 1 < blocks.length; i++) {
    const hit = all[i].find((a) => all[i + 1].some((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
    if (hit) found.push(`${name(blocks[i])} runs into ${name(blocks[i + 1])} at y=${Math.round(hit.bottom + scrollY)}`);
  }
  return found;
}, DECORATION);
