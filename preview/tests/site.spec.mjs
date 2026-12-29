import { test, expect, content, useVirtualTime, dist } from './fixtures.mjs';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { coveredText, coveredWork, cutText } from './covered-text.mjs';
import { scale, kindOf, PHONE } from '../src/data/scale.ts';

// admin/ is Tina's editor, not one of Pearl's pages
const htmlFiles = (dir) => readdirSync(dir).filter((f) => !(dir === dist && f === 'admin')).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? htmlFiles(p) : p.endsWith('.html') ? [p] : [];
});
const pathOf = (file) => file.slice(dist.length - 1).replace(/(index)?\.html$/, '') || '/';
const sitemap = [...readFileSync(join(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const meta = (html, attr, key) => html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1];

test.describe('every built page', () => {
  // the menu underlines the page you're on and nothing else: its own section's link (/shop for a product, /cart for the
  // cart), none on a page the menu doesn't list. Joe, 2026-12-16: on the cart "the shop is still underlined like I'm on
  // that page". /cart/thanks is the shop's, like every product's thank-you page: the cart is empty and gone by then.
  // a long address wraps after the @ on a phone, never mid-word (fixed 2026-12-12, ecc7fb6)
  test('breaks the footer email after the @', () => {
    for (const file of htmlFiles(dist)) {
      const mail = readFileSync(file, 'utf8').match(/<footer[\s\S]*?<a href="mailto:[^"]*"[^>]*>([\s\S]*?)<\/a>/)?.[1];
      if (mail) expect(mail, pathOf(file)).toMatch(/@<wbr\s*\/?>/);
    }
  });

  // the desk's tools are the home page's first screen and the camera its largest picture, so they load right away;
  // lazy, they held back the first full paint (fixed 2026-12-10, 0beeccc)
  test('loads the home desk\'s tools right away', () => {
    const desk = readFileSync(join(dist, 'index.html'), 'utf8').match(/<section class="desk"[\s\S]*?<\/section>/)?.[0];
    expect(desk, 'the home page has the desk').toBeTruthy();
    const tools = [...desk.matchAll(/<a class="obj[^"]*"[^>]*>\s*(<img[^>]*>)/g)].map(([, img]) => img);
    expect(tools.length, 'tools on the desk').toBeGreaterThan(0);
    expect(tools.filter((img) => !/loading="eager"/.test(img))).toEqual([]);
  });

  test('underlines in the menu only the page you are on', () => {
    for (const file of htmlFiles(dist)) {
      const path = pathOf(file);
      const nav = readFileSync(file, 'utf8').match(/<ul class="topnav">[\s\S]*?<\/ul>/)?.[0];
      expect(nav, `${path} has the menu`).toBeTruthy();
      const links = [...nav.matchAll(/<a href="([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g)].map(([, href, attrs, inner]) =>
        ({ href, current: /aria-current="page"/.test(attrs), mark: /class="mark"/.test(inner) }));
      const section = path === '/cart/thanks' ? '/shop' : `/${path.split('/')[1]}`;
      const expected = links.some((l) => l.href === section) ? section : null;
      expect(links.filter((l) => l.current).map((l) => l.href), `${path}: marked current`).toEqual(expected ? [expected] : []);
      expect(links.filter((l) => l.mark).map((l) => l.href), `${path}: underlined`).toEqual(expected ? [expected] : []);
    }
  });

  // Joe, 2026-12-16: "None of my Tina form fields appear on any pages on production", "We cannot have regression
  // here ever". The editor finds a page's fields by posting to each /tina-island/ endpoint the page names, as
  // @tinacms/bridge does; the Worker's static files answered every such post 405, so the editor found no forms.
  // This build has no content server (tinacms build --local), so here Tina's route answering at all is the test
  // (its fields, or its own "Island render failed"); scripts/editor-fields.mjs checks the fields on the live site
  // after each deploy and every day.
  test('sends the editor\'s form-field requests to Tina for every editable region', { tag: '@gate' }, async ({ request }) => {
    test.skip(test.info().project.name !== 'desktop', 'calls the Worker, once is enough');
    const endpoints = new Set(htmlFiles(dist).flatMap((f) =>
      [...readFileSync(f, 'utf8').matchAll(/data-tina-island="([^"]+)"/g)].map((m) => m[1].replaceAll('&amp;', '&'))));
    expect(endpoints.size).toBeGreaterThan(10);
    for (const endpoint of endpoints) {
      const response = await request.post(endpoint, {
        headers: { 'Content-Type': 'application/x-tina-preview+json', 'X-Tina-Prime': '1', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Site': 'same-origin' },
        data: '{}',
      });
      expect(response.status(), endpoint).not.toBe(405);
      expect(await response.text(), endpoint).toMatch(/data-tina-form=|Island render failed/);
    }
  });

  // Joe, 2026-12-29: "Tina SMS is now missing a bunch of form fields ... We should have tests in place to make sure that
  // those never get disconnected". A page tells the editor its fields through /admin/bridge.js; an update stopped that file
  // being deployed, so every form was empty while the endpoints above still answered. This opens each page in a frame under
  // /admin, as the editor does (which needs a sign-in), and waits for it to offer a form.
  test('the editor connects to every editable page and gets its fields', { tag: '@gate' }, async ({ page }) => {
    test.skip(!test.info().project.name.startsWith('desktop'), 'the editor is used on a computer');
    const editable = htmlFiles(dist).filter((f) => readFileSync(f, 'utf8').includes('data-tina-island=')).map(pathOf);
    expect(editable.length).toBeGreaterThan(20);
    await page.route('**/admin/stand-in*', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><script>addEventListener("message", (e) => { if (e.data?.type === "open") document.title = "form offered"; })</script>',
    }));
    // stands in for Tina Cloud, which this build has no keys for
    await page.route('**/tina-island/**', (route) => route.fulfill({
      contentType: 'text/html',
      body: `<div data-tina-form='${JSON.stringify({ id: 'form', query: 'query', variables: {}, data: {} })}'></div>`,
    }));
    for (const path of editable) {
      await page.goto('/admin/stand-in');
      await page.evaluate((src) => { document.body.append(Object.assign(document.createElement('iframe'), { src })); }, path);
      await expect(page, `${path} offers the editor its form`).toHaveTitle('form offered');
    }
  });

  test('has its metadata, one h1, and is in the sitemap if indexable', { tag: '@gate' }, () => {
    test.skip(test.info().project.name !== 'desktop', 'reads files, once is enough');
    const pages = htmlFiles(dist).map((f) => ({ path: pathOf(f), html: readFileSync(f, 'utf8') }));
    const indexable = pages.filter((p) => !p.html.includes('name="robots" content="noindex"'));
    expect(indexable.map((p) => p.path).sort()).toEqual([...sitemap].sort());
    for (const { path, html } of pages) {
      expect(html, path).toMatch(/<title>[^<]+<\/title>/);
      const description = meta(html, 'name', 'description');
      expect(description?.length, `${path} description`).toBeGreaterThan(0);
      expect(description.length, `${path} description`).toBeLessThanOrEqual(160);
      expect(meta(html, 'name', 'color-scheme'), path).toBe('only light');
      expect(html, path).toContain('<meta name="darkreader-lock"');
      expect(html.match(/<h1[\s>]/g)?.length, `${path} h1 count`).toBe(1);
      const image = new URL(meta(html, 'property', 'og:image')).pathname;
      expect(existsSync(join(dist, image)), `${path} og:image ${image}`).toBe(true);
      const sameTab = [...html.matchAll(/<a\b[^>]*href="https?:[^>]*>/g)].map((m) => m[0]).filter((a) => !/target="_blank"/.test(a));
      expect(sameTab, `${path}: links to other sites open in a new tab`).toEqual([]);
      // Joe: prices on a product's own page, once, and on the shop page, one a product ("1y", 2026-12-16); nowhere else
      const prices = html.match(/>(from )?\$[\d,.]+</g) ?? [];
      // a price in words ("priced per piece") or not set yet ("price needed") isn't an amount (the custom commission, 2026-12-16)
      const unpriced = (html.match(/class="price[^"]*"[^>]*>(?!(from )?\$)/g) ?? []).length;
      const want = /^\/shop\/[^/]+$/.test(path) ? 1 - unpriced : path === '/shop' ? (html.match(/class="good"/g) ?? []).length - unpriced : 0;
      expect(prices.length, `${path}: prices shown`).toBe(want);
    }
    for (const { path, html } of indexable) expect(html, path).toContain('<link rel="canonical"');
    const titles = indexable.map((p) => p.html.match(/<title>([^<]+)/)[1]);
    expect(new Set(titles).size, 'titles are unique').toBe(titles.length);
    // a product's "Search & sharing" title, when she's set one, is its whole search title
    const { products } = JSON.parse(readFileSync('src/content/shop/shop.json', 'utf8'));
    for (const { slug, seo } of products.filter((p) => p.seo?.title)) {
      const { html } = pages.find((p) => p.path === `/shop/${slug}`);
      expect(html.match(/<title>([^<]+)/)[1], slug).toBe(seo.title);
    }
  });
});

for (const path of sitemap) {
  test(`${path} loads clean, fits the screen and passes axe`, { tag: '@gate' }, async ({ page }, info) => {
    const problems = [];
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
    // an uncaught exception is not a console message, so the line above never sees a script crashing
    page.on('pageerror', (e) => problems.push(`uncaught: ${e.message}`));
    // a lazy picture with sizes="auto" can drop the copy it started for a bigger one once the layout settles, which
    // the browser reports as a failed request (phone /shop, 2026-12-11); the check after load sees the copy it kept
    const swapped = (r) => r.resourceType() === 'image' && /ERR_ABORTED|cancelled/i.test(r.failure()?.errorText ?? '');
    page.on('requestfailed', (r) => swapped(r) || problems.push(`failed (${r.failure()?.errorText}): ${r.url()}`));
    page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()}: ${r.url()}`));
    await page.goto(path, { waitUntil: 'networkidle' });
    expect(problems).toEqual([]);
    const broken = await page.$$eval('img', (imgs) => imgs.filter((i) => i.complete && i.currentSrc && !i.naturalWidth).map((i) => i.currentSrc));
    expect(broken, 'pictures that loaded but show nothing').toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sideways scroll').toBe(0);
    expect(await cutText(page), 'text past the screen edge').toEqual([]);
    if (info.project.name === 'phone') {
      await page.setViewportSize({ width: 320, height: 640 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sideways scroll at 320').toBe(0);
      expect(await cutText(page), 'text past the screen edge at 320').toEqual([]);
    }
    // best-practice too: it caught the home page's two sticker sheets sharing one name
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
  });
}

// Joe: "Some of the collage elements are covering up important text", and tape never covers the work;
// Pearl: no collage over the pieces. Desktop and phone come from
// the projects; 740 is a tablet, or a laptop at 130% zoom, where the desk switches layout.
// One test per window: each scrolls the whole page, and the home page's two desktop windows in one test took 12 s of
// its 30 s on a quiet runner and ran out on a slow one (CI, 2026-12-21).
for (const path of sitemap) {
  test(`${path}: no decoration sits on text or on her work`, async ({ page }, info) => {
    if (info.project.name === 'desktop') await page.setViewportSize({ width: 740, height: 900 });
    await useVirtualTime(page);
    await page.goto(path, { waitUntil: 'networkidle' });
    expect(await coveredText(page)).toEqual([]);
    expect(await coveredWork(page)).toEqual([]);
  });
  // desktop at 1440; a phone at 320, its words only
  test(`${path}: no decoration sits on text or on her work in the second window`, async ({ page }, info) => {
    const desktop = info.project.name === 'desktop';
    test.skip(!desktop && info.project.name !== 'phone', 'desktop and phone have a second window');
    await page.setViewportSize(desktop ? { width: 1440, height: 900 } : { width: 320, height: 640 });
    await useVirtualTime(page);
    await page.goto(path, { waitUntil: 'networkidle' });
    expect(await coveredText(page)).toEqual([]);
    if (desktop) expect(await coveredWork(page)).toEqual([]);
  });
}

// Joe, 2026-12-15: "all the red bows should have die-cut lines around them. The red on red doesn't read very well": every
// bow and the ruby, wherever it sits, carries the white die-cut edge
for (const path of sitemap) {
  test(`${path}: every bow and ruby has its die-cut edge`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the same rule at every width');
    await page.goto(path, { waitUntil: 'networkidle' });
    const bare = await page.locator('img[src*="/bow-"], img[src*="/gem-ruby"]').evaluateAll((imgs) => imgs
      .filter((img) => img.getBoundingClientRect().width && !getComputedStyle(img).filter.includes('rgb(255, 255, 255)'))
      .map((img) => `${img.getAttribute('src')} in ${img.parentElement.className || img.parentElement.tagName}`));
    expect(bare).toEqual([]);
  });
}

// Joe, 2026-12-15: "The Tchotchki sizes vary wildly across the site": every bow, gem, pearl, blob and tape is one of its
// kind's steps on the size scale (src/data/scale.ts), at 0.7 on a phone. The collage boards draw theirs from the same
// steps but shrink as a whole (placement.unit.mjs covers them).
for (const path of sitemap) {
  test(`${path}: every tchotchke is on the size scale`, async ({ page }, info) => {
    test.skip(!['desktop', 'phone'].includes(info.project.name), 'a wide and a narrow screen');
    await page.goto(path, { waitUntil: 'networkidle' });
    const found = await page.evaluate(() => [...document.querySelectorAll('img.deco, img.sticker, .stuck-on, .stuck-layer img')]
      .filter((img) => !img.closest('.moodboard, .sticker-sheet') && img.offsetWidth)
      .map((img) => ({ src: img.getAttribute('src'), w: img.offsetWidth, scale: getComputedStyle(img).scale })));
    const off = found.filter(({ src, w, scale: sc }) => {
      const kind = kindOf(src);
      if (!kind) return false;
      const want = info.project.name === 'phone' ? String(PHONE) : 'none';
      return !scale[kind].some((step) => Math.abs(step - w) <= 1) || (sc !== want && !(sc === '1' && want === 'none'));
    }).map(({ src, w, scale: sc }) => `${src.split('/').pop()} ${w}px scale ${sc}`);
    expect(off).toEqual([]);
  });
}

// Joe, 2026-12-15: "I'm seeing repeats of things right next to each other, which sucks": no tchotchke within 300px of its twin
for (const path of sitemap) {
  test(`${path}: no tchotchke sits near its twin`, async ({ page }, info) => {
    test.skip(!['desktop', 'phone'].includes(info.project.name), 'a wide and a narrow screen');
    await page.goto(path, { waitUntil: 'networkidle' });
    const twins = await page.evaluate(() => {
      const file = (img) => (img.getAttribute('src') || '').split('/').pop();
      const pieces = [...document.querySelectorAll('.scatter img, img.deco, img.sticker, .moodboard .thing img, .moodboard img.jewel')]
        .filter((img) => !img.closest('.sticker-sheet, .past-end') && getComputedStyle(img).visibility !== 'hidden')
        .map((img) => { const r = img.getBoundingClientRect(); return { name: file(img), x: r.left + r.width / 2, y: r.top + scrollY + r.height / 2, w: r.width }; })
        .filter((p) => p.w > 0);
      const near = [];
      pieces.forEach((a, i) => pieces.slice(i + 1).forEach((b) => {
        if (a.name === b.name && Math.hypot(a.x - b.x, a.y - b.y) < 300) near.push(`${a.name} ${Math.round(Math.hypot(a.x - b.x, a.y - b.y))}px apart at y ${Math.round(a.y)}`);
      }));
      return near;
    });
    expect(twins).toEqual([]);
  });
}

// "just mobile we can get rid of them" (Joe, 2026-12-16; DECISIONS.md): margin jewels on tablet and desktop only
test('the margin collage shows on a tablet, not on a phone', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own sizes');
  for (const [width, shown] of [[390, false], [768, true]]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/about');
    expect(await page.locator('.scatter:not(.pinned)').isVisible(), `${width}px`).toBe(shown);
  }
});

test('the header sits in the same place on every page', async ({ page }) => {
  const spots = new Set();
  for (const path of ['/', '/about', '/work', '/work/portraits', '/shop', '/shop/gift-card', '/contact', '/404']) {
    await page.goto(path);
    const box = await page.locator('.site-head').boundingBox();
    spots.add(`${Math.round(box.x)},${Math.round(box.y)},${Math.round(box.width)}`);
  }
  expect([...spots]).toHaveLength(1);
});

test('a series opens a piece in the detail view and steps through', async ({ page }) => {
  await page.goto('/work/portraits');
  const pieces = await page.locator('.tiles a').count();
  await page.locator('.tiles a').nth(2).click();
  const viewer = page.locator('dialog.viewer');
  await expect(viewer).toBeVisible();
  // the contact sheet holds the whole series and circles the piece shown
  const frames = viewer.locator('.frames a');
  await expect(frames).toHaveCount(pieces);
  await expect(frames.nth(2)).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(frames.nth(3)).toHaveAttribute('aria-current', 'true');
  await expect(viewer.locator('.frames [aria-current]')).toHaveCount(1);
  // a frame on the sheet opens its piece, in the viewer
  await frames.nth(0).click();
  await expect(frames.nth(0)).toHaveAttribute('aria-current', 'true');
  await expect(viewer).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(frames.nth(3)).toHaveAttribute('aria-current', 'true');
  await expect(viewer.locator('.plate img')).toHaveJSProperty('complete', true);
  const fourth = content('work/work').series.find((s) => s.slug === 'portraits').images[3].replace(/^.*\/|\.\w+$/g, '');
  expect(await viewer.locator('.plate img').evaluate((img) => img.currentSrc), 'the WebP copy, not the original JPEG').toMatch(new RegExp(`/${fourth}-\\d+\\.webp$`));
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(page.locator('.tiles a').nth(3)).toBeFocused();
});

test('a visitor makes a blackout poem from the words they keep', async ({ page }) => {
  await page.goto('/work/blackout-poems');
  const poem = page.locator('[data-blackout]');
  const kept = [poem.locator('.bo-text button').nth(0), poem.locator('.bo-text button').nth(2)];
  const keptWords = [];
  for (const word of kept) {
    keptWords.push(await word.textContent());
    await word.click();
  }
  await poem.getByRole('button', { name: 'black out the rest' }).click();
  await expect(poem.locator('.hint')).toHaveText(`your poem: ${keptWords.join(' ')}`);
  await expect(poem.locator('.bo-text button:not([aria-hidden])')).toHaveCount(2);
  await poem.getByRole('button', { name: 'start over' }).click();
  await expect(poem.locator('.bo-text button[aria-hidden]')).toHaveCount(0);
});

test('the footer says what Pearl is probably doing, one of her lines', async ({ page }) => {
  await page.goto('/');
  const line = page.locator('[data-probably]');
  const lines = JSON.parse(await line.getAttribute('data-probably'));
  expect(lines.length).toBeGreaterThan(1);
  expect(lines).toContain((await line.textContent()).trim());
});

test('old direction links land on the page in one hop', { tag: '@gate' }, async ({ request }) => {
  for (const [from, to] of [['/b/about', '/about'], ['/b', '/'], ['/a/work/portraits', '/work/portraits'], ['/f/shop', '/shop'],
    // her old Squarespace URLs
    ['/dirty-kiss', '/work/dirty-kiss'], ['/diggarden', '/about'], ['/store', '/shop'], ['/store/p/boudoir-phography', '/shop/boudoir-portraits']]) {
    const r = await request.get(from, { maxRedirects: 0 });
    expect(r.status(), from).toBe(301);
    expect(new URL(r.headers().location, 'http://x').pathname, from).toBe(to);
  }
});

test('the 404 offers the closest page for a typo, and nothing for nonsense', { tag: '@gate' }, async ({ page }) => {
  await page.goto('/abuot');
  await expect(page.locator('[data-closest] a')).toHaveAttribute('href', '/about');
  await expect(page.locator('[data-asked]')).toHaveText('/abuot');
  // the typewriter types the note round its links, so they're still links when it's done
  await expect.poll(async () => (await page.locator('[data-typewriter] .untyped').allTextContents()).join(''), { timeout: 6000 }).toBe('');
  await expect(page.locator('[data-typewriter] a[href="/"]')).toHaveText(content('pages/not-found').frontPage);
  // one "probably" line for the whole page: the note and the footer agree
  const probably = await page.locator('[data-probably]').allTextContents();
  expect(new Set(probably).size, probably.join(' / ')).toBe(1);
  await page.goto('/zzzzzzzzzzzzzzzz');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('[data-closest]')).toBeHidden();
});

// the product page with the most pictures
const heaviestProduct = content('shop/shop').products.toSorted((a, b) => (b.examples?.length ?? 0) - (a.examples?.length ?? 0))[0];

test.describe('speed', () => {
  for (const path of ['/', '/about', '/work', '/work/portraits', '/shop', `/shop/${heaviestProduct.slug}`, '/contact', '/postcards']) {
    test(`${path}: the largest picture isn't lazy, and images stay under 1.5 MB`, async ({ page }) => {
      let imageBytes = 0;
      const unread = [];
      page.on('response', async (r) => {
        // a redirect has no body; its target arrives as its own response
        if (r.request().resourceType() !== 'image' || (r.status() >= 300 && r.status() < 400)) return;
        try {
          imageBytes += (await r.body()).length;
        } catch (err) {
          unread.push(`${r.url()}: ${err.message}`);
        }
      });
      await page.goto(path, { waitUntil: 'networkidle' });
      const lcp = await page.evaluate(() => new Promise((done) => new PerformanceObserver((list) => {
        const el = list.getEntries().at(-1).element;
        done(el?.tagName === 'IMG' ? { loading: el.loading, src: el.currentSrc } : null);
      }).observe({ type: 'largest-contentful-paint', buffered: true })));
      if (lcp) expect(lcp.loading, `LCP ${lcp.src}`).not.toBe('lazy');
      expect(unread, 'images the budget could not weigh').toEqual([]);
      expect(imageBytes, 'image bytes').toBeLessThan(1.5 * 1024 * 1024);
    });

    test(`${path}: pictures in the flow reserve their space`, async ({ page }) => {
      await page.goto(path);
      const unsized = await page.locator('img').evaluateAll((imgs) => imgs
        .filter((img) => !['absolute', 'fixed'].includes(getComputedStyle(img).position))
        .filter((img) => !(img.getAttribute('width') && img.getAttribute('height')) && getComputedStyle(img).aspectRatio === 'auto')
        .map((img) => img.getAttribute('src')));
      expect(unsized).toEqual([]);
    });

    test(`${path}: collage pieces offer their smaller copies`, async ({ page }) => {
      await page.goto(path);
      // the typewriter is the home page's largest picture, loaded at once, so it can't size itself with sizes="auto";
      // an SVG (the retraced oyster) is the same file at every size
      const fullSizeOnly = await page.locator('img[src^="/kit/ref/"]:not(.typewriter):not([srcset]), img.sticker:not([srcset]):not([src$=".svg"])')
        .evaluateAll((imgs) => imgs.map((img) => img.getAttribute('src')));
      expect(fullSizeOnly).toEqual([]);
    });
  }
});

test('security.txt is served and a month from lapsing at the latest', { tag: '@gate' }, async ({ request }) => {
  const r = await request.get('/.well-known/security.txt');
  expect(r.status()).toBe(200);
  const text = await r.text();
  expect(text).toMatch(/^Contact: mailto:/m);
  const expires = new Date(text.match(/^Expires: (.+)$/m)[1]);
  expect(expires.getTime() - Date.now(), 'renew Expires in src/pages/.well-known/security.txt.ts').toBeGreaterThan(30 * 864e5);
});

// _headers is only a file until the Worker serves it: a page the Worker renders itself, or a rule whose path stops
// matching, goes out with none of these
test('every page and the 404 go out with the security headers', { tag: '@gate' }, async ({ request }) => {
  test.skip(test.info().project.name !== 'desktop', 'reads headers, once is enough');
  for (const path of [...sitemap, '/no-such-page']) {
    const headers = (await request.get(path, { maxRedirects: 0 })).headers();
    for (const name of ['content-security-policy', 'strict-transport-security', 'x-content-type-options', 'referrer-policy', 'permissions-policy', 'x-frame-options']) {
      expect(headers[name], `${path}: ${name}`).toBeTruthy();
    }
    expect(headers['content-security-policy'], path).toContain("object-src 'none'");
  }
});

test('links to other sites open safely', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files, once is enough');
  for (const file of htmlFiles(dist)) {
    const unsafe = [...readFileSync(file, 'utf8').matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)].map((m) => m[0]).filter((a) => !/rel="noopener noreferrer"/.test(a));
    expect(unsafe, pathOf(file)).toEqual([]);
  }
});

// an inline script the CSP doesn't list by hash is blocked in the browser; Tina's island bootstrap is one, and its
// hash changes whenever a Tina update changes the script
test('the CSP allows every inline script on the pages', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files, once is enough');
  const csp = readFileSync(join(dist, '_headers'), 'utf8').match(/^\/\*\n(?:  .*\n)*?  Content-Security-Policy: (.*)$/m)[1];
  for (const file of htmlFiles(dist)) {
    const inline = [...readFileSync(file, 'utf8').matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g)];
    const missing = inline.map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).filter((h) => !csp.includes(h));
    expect(missing, pathOf(file)).toEqual([]);
  }
});

test('every priced product page describes itself to search as a Product with its price', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files, once is enough');
  for (const path of sitemap.filter((p) => p.startsWith('/shop/'))) {
    const html = readFileSync(join(dist, `${path}.html`), 'utf8');
    const ld = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((d) => d['@type'] === 'Product');
    // no amount on the page (a price in words, or none yet): no Product, since Google rejects one without an offer
    const amount = html.match(/>(?:from )?\$([\d,.]+)</);
    if (!amount) { expect(ld, path).toBeUndefined(); continue; }
    const shown = Number(amount[1].replaceAll(',', ''));
    expect(Number(ld.offers.price ?? ld.offers.lowPrice), `${path} price matches the page`).toBe(shown);
    expect(ld.offers.priceCurrency).toBe('USD');
    expect(ld.offers.availability, path).toBe('https://schema.org/InStock');
  }
});

test('visits are counted under the site\'s own host, and the 404 reports itself', async ({ page }) => {
  await page.goto('/nope-not-a-page');
  const host = new URL(readFileSync(join(dist, 'robots.txt'), 'utf8').match(/Sitemap: (\S+)/)[1]).host;
  await expect(page.locator('script[data-domain]')).toHaveAttribute('data-domain', host);
  expect(await page.evaluate(() => window.plausible.q?.map((a) => a[0]))).toEqual(['404']);
});

// "a URL where she can kind of like play around ... it's not linked on there, it doesn't show, and it doesn't get indexed
// on Google" until she turns it on (Joe, DECISIONS.md 2026-12-29)
test('a hidden series has a page, but no link, no place in the sitemap and a noindex; a shown one has all three', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files, once is enough');
  const pages = htmlFiles(dist).map((f) => ({ path: pathOf(f), html: readFileSync(f, 'utf8') }));
  for (const { slug, hidden } of JSON.parse(readFileSync('src/content/work/work.json', 'utf8')).series) {
    const path = `/work/${slug}`;
    const own = pages.find((p) => p.path === path);
    expect(own, `${path} is built`).toBeTruthy();
    expect(own.html.includes('name="robots" content="noindex"'), `${path} noindex`).toBe(!!hidden);
    expect(sitemap.includes(path), `${path} in the sitemap`).toBe(!hidden);
    // the pages that list her work; a link she types into her own words is hers to make
    const linking = pages.filter((p) => p !== own && /^\/($|work)/.test(p.path) && new RegExp(`"${path}["#]`).test(p.html)).map((p) => p.path);
    if (hidden) expect(linking, `${path} linked from`).toEqual([]);
    else expect(linking, `${path} linked from`).toContain('/work');
  }
});

test('robots.txt keeps AI training crawlers out and lets search crawlers in', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'reads a file, once is enough');
  // RFC 9309: a crawler obeys only the group naming it, else the * group
  const groups = readFileSync(join(dist, 'robots.txt'), 'utf8').split(/\n\s*\n/).map((block) => ({
    agents: [...block.matchAll(/^User-agent: (.+)$/gim)].map((m) => m[1].trim().toLowerCase()),
    blocked: /^Disallow: \/\s*$/im.test(block),
  }));
  const blocked = (bot) => (groups.find((g) => g.agents.includes(bot.toLowerCase())) ?? groups.find((g) => g.agents.includes('*'))).blocked;
  for (const bot of ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'meta-externalagent', 'CCBot']) expect(blocked(bot), bot).toBe(true);
  for (const bot of ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'Applebot']) expect(blocked(bot), bot).toBe(false);
});

test('every page reads with JavaScript off', { tag: '@gate' }, async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'once is enough');
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of sitemap) {
    await page.goto(path);
    await expect(page.locator('h1'), path).toBeVisible();
    await expect(page.locator('main'), path).not.toHaveCSS('opacity', '0');
  }
  await context.close();
});

// Joe's 4K ultra-wide: at 2560 the page sits in the one centered column; only the margin collage is outside it
test('at 2560 wide every page stays in the centered column', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'a computer width');
  await page.setViewportSize({ width: 2560, height: 1400 });
  for (const path of ['/', '/about', '/work', '/work/portraits', '/shop', '/shop/gift-card', '/postcards', '/bibliography', '/contact', '/404']) {
    await page.goto(path, { waitUntil: 'networkidle' });
    const outside = await page.evaluate(() => {
      const col = document.querySelector('.wrap').getBoundingClientRect();
      return [...document.querySelectorAll('.site-head *, main *, footer *')]
        // the home page's desk runs wall to wall on purpose (Joe: "the above the fold section to take up the full width of the page"),
        // and the notebook's sticker sheet hangs off the open book's corner, over the pages as they turn; the home
        // notebook itself scales up past the column on a big screen (Joe: "the notebook is kind of small on the page"),
        // centred, which its own test in decisions.spec checks
        .filter((el) => !el.closest('[aria-hidden="true"], dialog, .desk, [data-book] .nb') && el.getClientRects().length)
        .map((el) => [el, el.getBoundingClientRect()])
        // a band the full width of the screen is full-bleed on purpose (the page left open); its contents still count
        .filter(([, r]) => r.width && r.width < innerWidth && (r.left < col.left - 1 || r.right > col.right + 1))
        .map(([el, r]) => `${el.tagName.toLowerCase()}.${el.className} ${Math.round(r.left)}-${Math.round(r.right)}`);
    });
    expect(outside, path).toEqual([]);
  }
});

test('every redirect lands on a real page', { tag: '@gate' }, () => {
  test.skip(test.info().project.name !== 'desktop', 'reads files, once is enough');
  // the built pages, not the sitemap: an old link to a series she hides still opens it
  const built = htmlFiles(dist).map(pathOf);
  const targets = readFileSync(join(dist, '_redirects'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/)[1]);
  expect(targets.map((t) => t.split('#')[0]).filter((t) => !t.includes(':splat') && !built.includes(t))).toEqual([]);
});

test('the first Tab offers to skip the header, and it lands on the page', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'a keyboard');
  await page.goto('/about');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'skip to the page' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('the home page holds still while it loads', async ({ page }, info) => {
  test.skip(info.project.name === 'iphone', 'layout-shift entries are Chromium only');
  await page.goto('/', { waitUntil: 'networkidle' });
  // a buffered observer holds the shifts so far from the moment it observes, so takeRecords hands them over at once
  const cls = await page.evaluate(() => {
    const observer = new PerformanceObserver(() => {});
    observer.observe({ type: 'layout-shift', buffered: true });
    return observer.takeRecords().filter((e) => !e.hadRecentInput).reduce((sum, e) => sum + e.value, 0);
  });
  expect(cls).toBeLessThan(0.05);
});

// A product photo with no strip under it had no box until it loaded, so on a slow phone the copy under it jumped
// down when it arrived (CLS 0.15 on the commission page; fixed 2026-12-21). Pictures are held back here, so every
// product photo is measured as a slow phone first paints it.
test('every product photo holds its place before it loads', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'layout, one size');
  const xml = await (await page.request.get('/sitemap.xml')).text();
  const paths = [...xml.matchAll(/<loc>https?:\/\/[^/]+(\/shop\/[^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(paths.length).toBeGreaterThan(0);
  await page.route(/\/kit\/.*\.(webp|jpe?g|png)$/, () => {});
  const flat = [];
  for (const path of paths) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const box = await page.locator('.product img.work').first().evaluate((img) => {
      const r = img.getBoundingClientRect();
      return { width: r.width, height: r.height };
    });
    if (box.height < box.width / 4) flat.push(`${path}: ${Math.round(box.width)}x${Math.round(box.height)}`);
  }
  expect(flat).toEqual([]);
});

// A fallback that runs narrower or shorter than its font makes text jump when the font arrives: Lora's were 9-14%
// off, so the nav reflowed on every page of a slow phone ("bibliography" wrapped to the next line; fixed 2026-12-21).
// The faces are measured where each is used: the nav's bold italic, and copy in the others. Each fallback is a
// system font (Georgia, Courier New, Arial) that Macs, iPhones and Windows have and CI's Linux image doesn't, so it
// runs where they're installed.
test('every web font fallback takes the same room as its font', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'font metrics, one engine');
  await page.goto('/about');
  const missing = await page.evaluate(async () => {
    const sources = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules])
      .filter((rule) => rule instanceof CSSFontFaceRule && rule.style.getPropertyValue('font-family').includes('fallback'))
      .map((rule) => rule.style.getPropertyValue('src'));
    const found = await Promise.all(sources.map((src) => new FontFace('probe', src).load().then(() => true, () => false)));
    return sources.filter((_, i) => !found[i]);
  });
  test.skip(missing.length > 0, `the fallbacks' system fonts aren't installed here: ${missing.join(', ')}`);
  const off = await page.evaluate(async () => {
    const sample = 'about my work postcards contact bibliography shop cart Want something made just for you? I take custom commissions';
    const faces = [['italic 700', 'Lora'], ['normal 400', 'Lora'], ['normal 400', 'Pearl Typewriter'], ['normal 400', 'Pearl Stamp']];
    const box = (font) => {
      const s = document.createElement('span');
      s.textContent = sample;
      s.style.cssText = `font: ${font}; position: absolute; white-space: nowrap; line-height: normal`;
      document.body.append(s);
      const r = s.getBoundingClientRect();
      s.remove();
      return r;
    };
    const out = [];
    for (const [style, family] of faces) {
      await document.fonts.load(`${style} 24px "${family}"`);
      const real = box(`${style} 24px "${family}"`);
      const stand = box(`${style} 24px "${family} fallback"`);
      const width = stand.width / real.width;
      const height = stand.height / real.height;
      if (Math.abs(width - 1) > 0.02 || Math.abs(height - 1) > 0.02) out.push(`${style} ${family}: width ${width.toFixed(3)}, height ${height.toFixed(3)}`);
    }
    return out;
  });
  expect(off).toEqual([]);
});

// "the space between the top header and the top of that section differs between pages ... We need to make sure we
// have internal consistency" (Joe, 2026-12-14): every page starts the same distance under the header, and its last
// section stops the same distance above the footer (a row of loose stickers, .field, counts as part of the table)
test('every page starts and ends the same distance from the header and footer', async ({ page }, info) => {
  test.skip(!['desktop', 'phone'].includes(info.project.name), 'layout, desktop and phone');
  const xml = await (await page.request.get('/sitemap.xml')).text();
  const paths = [...xml.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1]).filter((p) => p !== '/');
  const off = [];
  for (const path of [...paths, '/no-such-page']) {
    await page.goto(path);
    const [top, bottom] = await page.evaluate(() => {
      const main = document.querySelector('main');
      const blocks = (el) => [...el.children].flatMap((e) => (getComputedStyle(e).display === 'contents' ? blocks(e) : [e]))
        .filter((e) => e.offsetHeight && !/absolute|fixed/.test(getComputedStyle(e).position) && !e.matches('script, style, dialog'));
      const all = blocks(main);
      const first = all[0];
      const last = all.filter((e) => !e.matches('.field')).at(-1);
      // offsets, not boxes: a tilted postcard's corners would read as a different gap
      const head = document.querySelector('.site-head');
      const top = main.offsetTop + first.offsetTop - (head.offsetTop + head.offsetHeight) + (first.matches('.crumb') ? 12 : 0);
      // the last section's margin falls through main's bottom, so measure to the footer itself
      const foot = document.querySelector('.colophon').getBoundingClientRect().top - main.getBoundingClientRect().top;
      const tail = foot - (last.offsetTop + last.offsetHeight) - (all.at(-1).matches('.field') ? all.at(-1).offsetHeight : 0);
      return [top, Math.round(tail)];
    });
    const want = parseFloat(await page.evaluate(() => { const d = document.createElement('div'); d.style.height = 'var(--gap-section)'; document.body.append(d); const h = d.offsetHeight; d.remove(); return h; }));
    if (top !== 30) off.push(`${path}: starts ${top}px under the header`);
    // the wide 404 page is loose cards on a table, whose own room is the gap: its lowest card ends ~90px up
    const looseDesk = path === '/no-such-page' && info.project.name === 'desktop';
    if (!looseDesk && Math.abs(bottom - want) > 1) off.push(`${path}: ends ${bottom}px above the footer, not ${want}`);
  }
  expect(off).toEqual([]);
});

// Joe, 2026-12-14: "it's not super clear that ... pearl's featured in it": each clipping says so, and signs her quote
test('a press clipping on /about says it features Pearl and credits her quote to her', async ({ page }) => {
  const about = content('pages/about');
  const clips = about.sections.filter((s) => s._template === 'clippings').flatMap((s) => s.clippings);
  expect(clips.length, 'the about page has press').toBeGreaterThan(0);
  const name = content('settings/site').name;
  await page.goto('/about');
  for (const c of clips) {
    const clip = page.locator('.clip-paper', { has: page.getByRole('link', { name: c.headline }) });
    await expect(clip.getByRole('link', { name: c.headline })).toHaveAttribute('href', c.link);
    await expect(clip.locator('.featuring')).toHaveText(`featuring ${name}`);
    // tape never covers her words (DECISIONS.md 2026-12-10); CI's fonts set the paper's name wider than a Mac's
    const tape = await clip.locator('.tape').boundingBox(), outlet = await clip.locator('.outlet').boundingBox();
    expect(tape.y + tape.height, 'the tape sits above the paper\'s name').toBeLessThanOrEqual(outlet.y);
    if (c.quote) await expect(clip.locator('blockquote')).toHaveText(`${c.quote}— ${name}`);
  }
});

// Pearl's design settings under Site details (2026-12-16): the header spells her name as she types it, and the home
// notebook turns through the series she picked, in her order, then her "New in the shop" pick ("1b", Joe, 2026-12-16)
test('the header and the home notebook follow her Site details', { tag: '@gate' }, async ({ page }) => {
  const site = content('settings/site');
  const hidden = new Set(content('work/work').series.filter((s) => s.hidden).map((s) => s.slug));
  await page.goto('/');
  await expect(page.locator('.site-head .name')).toHaveText(site.name.toUpperCase());
  const hrefs = await page.locator('.book a.cover-link:not(.title-page *)').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
  // (the title page's few pieces are from the series she left out)
  const shop = site.notebookShop ? [`/shop/${site.notebookShop}`] : [];
  expect([...new Set(hrefs)]).toEqual([...site.notebook.filter((slug) => !hidden.has(slug)).map((slug) => `/work/${slug}`), ...shop]);
  await expect(page.locator('.book .notes .kicker', { hasText: 'new in the shop' })).toHaveCount(shop.length);
});

// "3a" (Joe, 2026-12-16): under "buy now", what you get, the shipping for a zine she posts, and a way to ask; a fact she
// hasn't filled in says it's needed
test('a product page says what you get and, for a zine, the shipping', async ({ page }) => {
  const { products } = content('shop/shop');
  for (const kind of ['zine', 'download']) {
    const p = products.find((x) => x.kind === kind && x.action === 'buy' && !x.soldOut);
    await page.goto(`/shop/${p.slug}`);
    const facts = page.locator('.facts li');
    await expect(facts.first()).toHaveText(`${p.digital?.checkout ? 'printed' : 'what you get'}: ${p.includes ?? 'needed'}`);
    await expect(facts.filter({ hasText: 'shipping:' })).toHaveCount(kind === 'zine' || p.shipping ? 1 : 0);
    await expect(facts.last().getByRole('link', { name: 'write to me' })).toHaveAttribute('href', '/contact');
  }
});

// Joe, 2026-12-16: "clicking on the section title takes you to that landing page", the series its big cover opens;
// anywhere on the title's page counts, which a stamped title's ink mask once clipped back to the word
test('a section title on my work opens the series its big cover opens', async ({ page }) => {
  await page.goto('/work');
  const spread = page.locator('.work-spread').filter({ has: page.getByRole('heading', { name: 'poetry', exact: true }) });
  const cover = await spread.locator('a.cover-link.big').getAttribute('href');
  await expect(spread.getByRole('link', { name: 'poetry', exact: true })).toHaveAttribute('href', cover);
  const titlePage = spread.locator('> .page').first();
  await titlePage.scrollIntoViewIfNeeded();
  await expect(spread.locator('h2')).toHaveClass(/(^|\s)stamped/);
  const box = await titlePage.boundingBox();
  await page.mouse.click(box.x + box.width * 0.15, box.y + box.height * 0.85);
  await expect(page).toHaveURL(cover);
});
