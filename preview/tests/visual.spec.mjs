// Screenshots of the parts every page shares, so a style change shows up as a failed test.
// Baselines are drawn in the Playwright Linux image that CI runs in (npm run test:visual:update), so other
// systems skip these: fonts render differently on a Mac.
import { test, expect } from './fixtures.mjs';

const hide = '.scatter, [data-probably], [data-clock], .deco { visibility: hidden !important; }';

test.beforeEach(({}, info) => {
  test.skip(process.platform !== 'linux', 'baselines are Linux Chromium');
  test.skip(info.project.name === 'iphone', 'Chromium baselines only');
});

// The product and tiles shots open whichever thing her shop and work pages list first, since she can rename or
// remove any one of them, and draw it with fixed words and the oyster mark for every photo
for (const [name, path, selector, follow] of [
  ['header', '/about', '.site-head'],
  ['footer', '/about', '.colophon'],
  ['product', '/shop', '.product', '.goods a.buy'],
  // series links only: /work opens with the everything collage, whose pieces link to /work/<series>#n and whose card to /work/everything
  ['tiles', '/work', '.tiles', 'main a[href^="/work/"]:not([href*="#"]):not([href="/work/everything"])'],
]) {
  test(`${name} looks the same`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'networkidle' });
    if (follow) await page.goto(await page.locator(follow).first().getAttribute('href'), { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    // the footer's "Pearl is probably" line is drawn at random each visit, and a long one wraps the footer a line
    // taller on a phone; hidden or not, it takes its space, so every run uses her shortest line
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('[data-probably]'))
        el.textContent = JSON.parse(el.dataset.probably).reduce((a, b) => (b.length < a.length ? b : a));
    });
    // Pearl edits the menu, her name, email and town in the CMS, and a push to main only deploys once these pass,
    // so they draw the header and footer with the words the baselines were drawn with: a style change still fails
    // here, and her saves still go live (moving "shop" to the end failed the phone header on 2026-12-11)
    await page.evaluate((nav) => {
      for (const list of document.querySelectorAll('.topnav, .foot-nav')) {
        const current = list.querySelector('[aria-current]')?.getAttribute('href');
        const template = list.querySelector('li');
        list.replaceChildren(...nav.map(([href, label]) => {
          const item = template.cloneNode(true);
          const link = item.querySelector('a');
          link.setAttribute('href', `/${href}`);
          link.textContent = label;
          link.removeAttribute('aria-current');
          // the open page's underline is its own bar (SiteNavBody), which textContent just removed
          if (current === `/${href}`) {
            link.setAttribute('aria-current', 'page');
            if (list.matches('.topnav')) link.append(Object.assign(document.createElement('span'), { className: 'mark', ariaHidden: 'true' }));
          }
          return item;
        }));
      }
      const colophon = document.querySelector('.colophon');
      colophon.querySelector('.name').textContent = 'Pearl Monroe';
      colophon.querySelector('a[href^="mailto:"]').textContent = 'hellopearlmonroe@gmail.com';
      colophon.querySelector('.foot-cols > div > p').textContent = 'Saint Paul, Minnesota';
    }, [['about', 'about'], ['work', 'my work'], ['shop', 'shop'], ['postcards', 'postcards'], ['bibliography', 'bibliography'], ['contact', 'contact']]);
    await page.evaluate(async () => {
      const product = document.querySelector('.product');
      if (product) {
        product.querySelectorAll('[data-strip], [data-strip-count]').forEach((el) => el.remove());
        const title = product.querySelector('h1');
        title.textContent = '"and still, we bloom" zine';
        title.parentElement.querySelectorAll(':scope > p:not(.price)').forEach((el) => el.remove());
        const price = product.querySelector('.price');
        price.textContent = '$5';
        price.after(Object.assign(document.createElement('p'), { textContent: 'A tiny zine reflecting on the inspiration of flowers in the face of hardship.' }));
        // her "what you get" and shipping lines change as she edits them: fixed words here, like the description's
        const facts = product.querySelector('.facts');
        if (facts) {
          const ask = facts.lastElementChild;
          const line = (text) => Object.assign(document.createElement('li'), { textContent: text });
          facts.replaceChildren(line('what you get: a printed zine'), line('shipping: ships anywhere in the US'), ask);
        }
      }
      const tiles = document.querySelector('.tiles');
      if (tiles) {
        const template = tiles.querySelector('li');
        template.querySelector('.words')?.remove();
        tiles.replaceChildren(...Array.from({ length: 10 }, () => template.cloneNode(true)));
      }
      const photos = [...document.querySelectorAll('.product img.work, .tiles img')];
      for (const img of photos) {
        img.removeAttribute('srcset');
        Object.assign(img, { loading: 'eager', src: '/kit/oyster-176.webp', width: 176, height: 176 });
        // the box keeps her photo's shape (--frame, ProductBody.astro); the stand-in takes its own
        img.closest('[data-strip-main]')?.style.removeProperty('--frame');
      }
      await Promise.all(photos.map((img) => img.decode()));
    });
    // started on a whole screen pixel (a phone has 2.625 to a CSS pixel): a screenshot rounds the box's edges
    // outward, so the fraction left by whatever is above it (her /about writing, which she edits) would make the
    // same footer 1px taller or shorter
    await page.locator(selector).first().evaluate((el) => {
      const top = (el.getBoundingClientRect().top + scrollY) * devicePixelRatio;
      el.style.translate = `0 ${(Math.ceil(top) - top) / devicePixelRatio}px`;
    });
    await expect(page.locator(selector).first()).toHaveScreenshot(`${name}.png`, { animations: 'disabled', style: hide, maxDiffPixelRatio: 0.01 });
  });
}
