// Crawls Pearl's Canva site and her Squarespace site and saves every image,
// sticker and font they use into assets/<site>/, plus assets/manifest.json
// (source URL, the pages it appears on, saved file). Re-run any time:
//   npm run pull-assets
import { chromium, errors } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const SITES = [
  { name: 'canva', start: 'https://pearlmonroe.my.canva.site/' },
  { name: 'squarespace', start: 'https://www.ontheshelfstudio.com/' },
];
// Only her own files: embeds, icon sprites and bot checks come from other hosts.
const OWN_HOSTS = ['pearlmonroe.my.canva.site', 'www.ontheshelfstudio.com', 'images.squarespace-cdn.com'];
const SKIP_PATHS = /\/(cart|account|checkout|commerce|s\/|api\/)/;
const MAX_PAGES = 80;
const OUT = path.resolve('assets');

// Squarespace serves resized copies; ask for the largest it has.
const fullSize = (url) =>
  url.includes('squarespace-cdn.com') ? url.split('?')[0] + '?format=2500w' : url;

const extFor = (contentType, url) => {
  const byType = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif',
    'image/svg+xml': '.svg', 'font/woff2': '.woff2', 'font/woff': '.woff', 'font/ttf': '.ttf', 'font/otf': '.otf' };
  return byType[contentType.split(';')[0].trim()] ?? (path.extname(new URL(url).pathname) || '.bin');
};

async function scrollEverything(page) {
  // The Canva site scrolls inside nested containers, not the window, so scroll every scrollable element.
  for (let pass = 0; pass < 40; pass++) {
    const moved = await page.evaluate(() => {
      let any = false;
      const scrollers = new Set([document.scrollingElement, ...[...document.querySelectorAll('*')].filter(
        (el) => el.scrollHeight > el.clientHeight + 4 && getComputedStyle(el).overflowY !== 'visible')]);
      for (const el of scrollers) {
        const before = el.scrollTop;
        el.scrollTop = before + el.clientHeight * 0.8;
        if (el.scrollTop !== before) any = true;
      }
      return any;
    });
    await page.waitForTimeout(400);
    if (!moved) break;
  }
  // Some pages (embeds) never go network-idle; lazy images are in by 10 s.
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch((e) => {
    if (!(e instanceof errors.TimeoutError)) throw e;
  });
}

async function crawl(browser, site) {
  const origin = new URL(site.start).origin;
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const found = new Map(); // url -> Set(pages)
  let current = '';
  const note = (url) => {
    if (!url || !OWN_HOSTS.includes(new URL(url, site.start).hostname)) return;
    if (!found.has(url)) found.set(url, new Set());
    found.get(url).add(current);
  };
  page.on('response', (res) => {
    const type = res.headers()['content-type'] ?? '';
    if (/^(image|font)\//.test(type) || /\.(woff2?|ttf|otf)(\?|$)/.test(res.url())) note(res.url());
  });

  const queue = [site.start];
  const seen = new Set();
  while (queue.length && seen.size < MAX_PAGES) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    current = new URL(url).pathname;
    const res = await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    if (!res || !res.ok()) {
      console.warn(`${site.name}: ${url} answered ${res?.status()}`);
      continue;
    }
    await scrollEverything(page);
    const { links, images } = await page.evaluate(() => ({
      links: [...document.querySelectorAll('a[href]')].map((a) => a.href),
      images: [
        ...[...document.querySelectorAll('img')].flatMap((i) => [i.dataset.src, i.dataset.image, i.currentSrc, i.src]),
        ...[...document.querySelectorAll('*')].map((el) => getComputedStyle(el).backgroundImage)
          .flatMap((bg) => [...bg.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1])),
      ].filter(Boolean),
    }));
    images.forEach(note);
    for (const link of links) {
      const u = new URL(link);
      u.hash = '';
      u.search = '';
      if (u.origin === origin && !SKIP_PATHS.test(u.pathname) && !seen.has(u.href)) queue.push(u.href);
    }
  }
  await page.close();
  console.log(`${site.name}: ${seen.size} pages, ${found.size} asset URLs`);
  return { found, pages: [...seen] };
}

async function download(site, found) {
  const dir = path.join(OUT, site.name);
  await mkdir(dir, { recursive: true });
  const saved = new Map(); // content hash -> entry, so the same file under several URLs is kept once
  const failures = [];
  for (const [url, pages] of found) {
    const source = fullSize(url);
    let res;
    try {
      res = await fetch(source);
      if (!res.ok && source !== url) res = await fetch(url);
    } catch (error) {
      failures.push(`${error.cause?.code ?? error.message} ${url}`);
      continue;
    }
    if (!res.ok) {
      failures.push(`${res.status} ${url}`);
      continue;
    }
    const type = res.headers.get('content-type') ?? '';
    if (!/^(image|font)\/|octet-stream/.test(type)) continue;
    const bytes = Buffer.from(await res.arrayBuffer());
    const hash = createHash('sha1').update(bytes).digest('hex').slice(0, 12);
    const existing = saved.get(hash);
    if (existing) {
      pages.forEach((p) => existing.pages.add(p));
      existing.urls.push(url);
      continue;
    }
    const firstPage = [...pages][0].replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'home';
    const base = path.basename(new URL(url).pathname, path.extname(new URL(url).pathname)).slice(0, 40);
    const file = path.join(dir, `${firstPage}__${base}-${hash}${extFor(type, url)}`);
    await writeFile(file, bytes);
    saved.set(hash, { file: path.relative(OUT, file), urls: [url], pages: new Set(pages), bytes: bytes.length });
  }
  return { entries: [...saved.values()].map((e) => ({ ...e, pages: [...e.pages] })), failures };
}

const browser = await chromium.launch();
const manifest = {};
for (const site of SITES) {
  const { found, pages } = await crawl(browser, site);
  const { entries, failures } = await download(site, found);
  manifest[site.name] = { pages, assets: entries, failures };
  console.log(`${site.name}: saved ${entries.length} files, ${failures.length} failed`);
  failures.forEach((f) => console.warn(`  failed: ${f}`));
}
await browser.close();
await writeFile(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
