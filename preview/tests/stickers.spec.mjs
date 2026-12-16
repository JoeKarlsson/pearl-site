// Her sticker sheet ("peel one off"): a jewel dropped on a page keeps a sticker's size.
import { test, expect, useVirtualTime } from './fixtures.mjs';

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'Chromium on the desktop, once'));

// a collage saved in a form the page can't read (an older version of the site, a hand-edited entry) starts fresh and
// says so in the console, instead of being dropped without a word (fixed 2026-12-11, a8feb51)
test('a saved collage the page can\'t read starts fresh with a warning', async ({ page }) => {
  await page.goto('/about', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.setItem('stickers:/about', '{not a collage'));
  const warnings = [];
  page.on('console', (m) => { if (m.type() === 'warning') warnings.push(m.text()); });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.reload({ waitUntil: 'networkidle' });
  expect(warnings.some((w) => /stickers not read/.test(w)), warnings.join('\n')).toBe(true);
  expect(errors).toEqual([]);
  await expect(page.locator('.stuck-on')).toHaveCount(0);
});

// Joe 2026-12-14, "putting a sticker on an image makes it huge!": the photo page's fill-the-page rule caught it
test('a jewel stuck on her about photo stays sticker sized', async ({ page }) => {
  await page.goto('/about', { waitUntil: 'networkidle' });
  const on = await page.evaluate(() => [...document.querySelectorAll('[data-book] .face, [data-book] .half.left, .spread .page')].findIndex((el) => el.matches('.bleed')));
  expect(on).toBeGreaterThanOrEqual(0);
  await page.evaluate((on) => localStorage.setItem('stickers:/about', JSON.stringify([{ name: 'flower-crystal', on, x: 50, y: 50, r: 0 }])), on);
  await page.reload({ waitUntil: 'networkidle' });
  const jewel = page.locator('.page.bleed > .stuck-on');
  await expect(jewel).toHaveCount(1);
  // a jewel's middle step on the size scale (src/data/scale.ts)
  expect(await jewel.evaluate((el) => el.getBoundingClientRect().width)).toBe(64);
});

// "over lap element with the header - BAD BAD BAD" (Joe, 2026-12-14): a page's corner sticker stays clear of the nav
test('corner stickers stay clear of the nav', async ({ page }) => {
  for (const width of [1512, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/about', '/contact', '/postcards']) {
      await page.goto(path, { waitUntil: 'networkidle' });
      const touching = await page.evaluate(() => {
        const links = [...document.querySelectorAll('header a')].map((a) => a.getBoundingClientRect()).filter((r) => r.width);
        return [...document.querySelectorAll('main .deco, main .sticker')].filter((el) => !el.closest('.scatter')).filter((el) => {
          const r = el.getBoundingClientRect();
          return links.some((n) => r.left < n.right && r.right > n.left && r.top < n.bottom + 4 && r.bottom > n.top);
        }).map((el) => el.outerHTML.slice(0, 80));
      });
      expect(touching, `${path} at ${width}px`).toEqual([]);
    }
  }
});

// "I'd rather just have those be persistent while you're like doing the scroll jacking" (Joe, 2026-12-14): a jewel
// stuck on the table along the notebook's turning stays on screen with it, kept ones from before included
test('a table jewel kept along the home notebook pins with it', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const y = await page.evaluate(() => {
    const book = document.querySelector('[data-book]').getBoundingClientRect();
    const wrap = document.querySelector('.wrap').getBoundingClientRect();
    return Math.round(book.top - wrap.top + book.height * 0.6);
  });
  await page.evaluate((y) => localStorage.setItem('stickers:/', JSON.stringify([{ name: 'sequin', x: 0, y, r: 0 }])), y);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('[data-book] .stage > .stuck-layer img')).toHaveCount(1);
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('stickers:/')))[0].pin).toBe(true);
});

// the accessibility pass (2026-12-14, WCAG 2.1.1 and 4.1.3): a jewel stuck by keyboard is announced, and the
// keyboard can take the collage off again, since a stuck jewel peels with a click only
test('a keyboard sticks a jewel, hears it, and peels them all off', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'a keyboard');
  await page.goto('/about', { waitUntil: 'networkidle' });
  const sheet = page.locator('[data-stickers]').first();
  await sheet.locator('button[data-name="gem-ruby"]').focus();
  await page.keyboard.press('Enter');
  await expect(sheet.locator('[role=status]')).toHaveText('ruby stuck beside the page');
  await expect(page.locator('.stuck-layer img')).toHaveCount(1);
  const peelAll = sheet.getByRole('button', { name: 'peel them all off' });
  await peelAll.focus();
  await expect(peelAll).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('.stuck-layer img, .stuck-on')).toHaveCount(0);
  await expect(sheet.locator('[role=status]')).toHaveText('all peeled off');
  expect(await page.evaluate(() => localStorage.getItem('stickers:/about'))).toBe('[]');
  await expect(peelAll).toBeHidden();
});

// "The red on red doesn't read very well" (Joe, 2026-12-15): a red bow a visitor sticks down keeps the white die-cut
// edge too, not only the ones the page places (fixed 2026-12-11, 589ef37)
test('a red bow stuck on the page keeps its white edge', async ({ page }) => {
  await page.goto('/about', { waitUntil: 'networkidle' });
  const on = await page.evaluate(() => [...document.querySelectorAll('[data-book] .face, [data-book] .half.left, .spread .page')].findIndex((el) => el.matches('.bleed')));
  await page.evaluate((on) => localStorage.setItem('stickers:/about', JSON.stringify([{ name: 'bow-velvet-red', on, x: 50, y: 50, r: 0 }])), on);
  await page.reload({ waitUntil: 'networkidle' });
  const bow = page.locator('img.stuck-on[src*="/bow-velvet-red"]');
  await expect(bow).toHaveCount(1);
  expect(await bow.evaluate((img) => getComputedStyle(img).filter)).toContain('rgb(255, 255, 255)');
});

// Joe 2026-12-16, "the stickers ... don't show up at all in the footer": the footer painted its red over the layer
// jewels stick to, so one put down on the footer, or on the red beside it, vanished under it
test('a jewel put down on the footer, or beside it, shows and peels off', async ({ page }) => {
  await useVirtualTime(page);
  await page.goto('/about', { waitUntil: 'networkidle' });
  await page.until(() => page.evaluate(() => document.documentElement.hasAttribute('data-scrap-ready')), 'scrapbook.js set up');
  const button = page.locator('[data-stickers] button[data-name]').first();
  await button.scrollIntoViewIfNeeded();
  const foot = page.locator('footer.colophon');
  for (const where of ['on', 'beside']) {
    await button.click();
    await expect(page.locator('.sticker-ghost'), 'carried').toHaveCount(1);
    await foot.scrollIntoViewIfNeeded();
    const f = await foot.boundingBox();
    const [x, y] = where === 'on' ? [f.x + f.width / 2, f.y + f.height - 30] : [30, f.y + f.height / 2];
    await page.mouse.click(x, y);
    await expect(page.locator('.sticker-ghost')).toHaveCount(0);
    // the jewel itself is under the pointer there, so a click peels it, and it is painted: the spot looks different without it
    const jewel = page.locator(where === 'on' ? '.colophon .stuck-on' : '.stuck-layer img:not(.poof-bit)');
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.matches('.stuck-on, .stuck-layer img'), [x, y]), where).toBe(true);
    await page.mouse.move(700, 5);
    await page.until(() => jewel.evaluate((el) => !el.getAnimations().length));
    const clip = await jewel.boundingBox();
    const shown = await page.screenshot({ clip });
    await jewel.evaluate((el) => { el.style.visibility = 'hidden'; });
    expect(shown.equals(await page.screenshot({ clip })), `${where}: seen`).toBe(false);
    await jewel.evaluate((el) => { el.style.visibility = ''; });
    await button.scrollIntoViewIfNeeded();
  }
});
