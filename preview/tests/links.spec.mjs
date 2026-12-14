// Every link looks like a link ("can you do a pass to make sure everything looks like a link?", Joe, 2026-12-14):
// underlined, or a button or tile with its own edge or fill. The header's nav reads as navigation by its place.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from './fixtures.mjs';

const dist = new URL('../dist/client/', import.meta.url).pathname;
const sitemap = [...readFileSync(join(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);

test.beforeEach(({}, info) => test.skip(!['desktop', 'phone'].includes(info.project.name), 'Chromium, desktop and phone'));

test('every text link outside the nav is underlined or drawn as a button', async ({ page }) => {
  for (const path of sitemap) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const plain = await page.evaluate(() => [...document.querySelectorAll('a[href]')].filter((a) => {
      if (a.closest('header, .sr-only, .skip') || a.querySelector('img') || !a.textContent.trim() || !a.getClientRects().length) return false;
      const cs = getComputedStyle(a);
      if (cs.visibility === 'hidden') return false;
      const underlined = [a, ...a.querySelectorAll('*')].some((el) => getComputedStyle(el).textDecorationLine.includes('underline'));
      const edged = parseFloat(cs.borderBottomWidth) > 0 || parseFloat(cs.borderTopWidth) > 0;
      const filled = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none';
      return !underlined && !edged && !filled;
    }).map((a) => a.textContent.trim().slice(0, 40)));
    expect(plain, path).toEqual([]);
  }
});
