// Each test pins a verdict from DECISIONS.md, quoted where it helps. When a verdict changes, change its test.
import { test, expect, content, useVirtualTime, dist } from './fixtures.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const builtFiles = readdirSync(dist, { recursive: true }).filter((f) => /\.(html|css)$/.test(f));
const stripeLinks = JSON.parse(readFileSync(new URL('../src/data/stripe-prices.json', import.meta.url), 'utf8'));
// a link the cart holds is an add button; one that asks the buyer something stays buy now (src/lib/cart.js)
const cartable = (url) => stripeLinks[url]?.cents != null && !stripeLinks[url].fields;
const buyText = (url, format) => (cartable(url) ? `add ${format ? `${format} ` : ''}to cart` : `buy${format ? ` ${format}` : ' now'}`);
const desktopOnly = () => test.skip(test.info().project.name !== 'desktop', 'reads files or checks layout once');

test('retired names and placeholders never reach the built site', { tag: '@gate' }, () => {
  desktopOnly();
  for (const file of builtFiles) {
    const text = readFileSync(join(dist, file), 'utf8');
    // CLAUDE.md: Joe Pastel is Joe's handwriting, never on Pearl's site
    expect(text, file).not.toMatch(/joe pastel/i);
    if (!file.endsWith('.html')) continue;
    // Pearl is rebranding under her own name and dropping "On the Shelf"
    expect(text, file).not.toMatch(/on the shelf/i);
    // Stripe, not Ko-fi; no "link needed" placeholders on the shop
    expect(text, file).not.toMatch(/ko-?fi|link needed/i);
    // previews speak to her directly, never "her Canva site" (comments and styles aside)
    expect(text.replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ''), file).not.toMatch(/canva/i);
  }
});

test('the shop: buy things check out through Stripe, shoots and commissions go through contact', { tag: '@gate' }, async ({ page }) => {
  desktopOnly();
  await page.goto('/shop');
  const all = content('shop/shop').products;
  const products = (await page.locator('.goods').first().locator('a.buy').evaluateAll((as) => as.map((a) => new URL(a.href).pathname)))
    .filter((path) => all.find((p) => `/shop/${p.slug}` === path).action === 'buy');
  expect(products.length).toBeGreaterThan(0);
  for (const path of products) {
    await page.goto(path);
    const buy = page.locator('a.act.buy').first();
    const product = all.find((p) => `/shop/${p.slug}` === path);
    await expect(buy, path).toHaveText(buyText(product.checkout, product.digital?.checkout ? 'printed' : ''));
    await expect(page.getByText('secure checkout by Stripe'), path).toBeVisible();
    const href = await buy.getAttribute('href');
    if (href) expect(href, path).toMatch(/^https:\/\/buy\.stripe\.com\//);
  }
  for (const { slug, action } of all.filter((p) => p.action !== 'buy')) {
    await page.goto(`/shop/${slug}`);
    if (action === 'book') await expect(page.getByRole('link', { name: 'Book a shoot' }), slug).toHaveAttribute('href', '/contact');
    else await expect(page.getByRole('link', { name: 'email me', exact: true }), slug).toHaveAttribute('href', /^mailto:.+@.+\?subject=/);
  }
});

test('every buy button goes to its own Stripe Payment Link', { tag: '@gate' }, async ({ page }) => {
  desktopOnly();
  await page.goto('/shop');
  const buyable = content('shop/shop').products.filter((p) => p.action === 'buy').map((p) => `/shop/${p.slug}`);
  const products = (await page.locator('.goods').first().locator('a.buy').evaluateAll((as) => as.map((a) => new URL(a.href).pathname)))
    .filter((path) => buyable.includes(path));
  expect(products.length).toBeGreaterThan(0);
  const links = [];
  for (const path of products) {
    await page.goto(path);
    links.push(await page.locator('a.act.buy').first().getAttribute('href'));
  }
  for (const href of links) expect(href).toMatch(/^https:\/\/buy\.stripe\.com\//);
  expect(new Set(links).size, 'each product its own link').toBe(links.length);
});

// Joe, 2026-12-16: "6", Stripe sends buyers back to a thank-you page on her site
test('every buy product has a thank-you page with her note on what happens next, kept out of search', { tag: '@gate' }, async ({ page }) => {
  desktopOnly();
  const shop = content('shop/shop');
  for (const p of shop.products.filter((x) => x.action === 'buy')) {
    await page.goto(`/shop/${p.slug}/thanks`);
    await expect(page.locator('h1')).toHaveText('thank you!');
    await expect(page.locator('.sheet')).toContainText(p.title);
    await expect(page.locator('.sheet .needed'), `${p.slug} needs its "After they pay" note`).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    if (!p.digital?.checkout) continue;
    await page.goto(`/shop/${p.slug}/thanks/digital`);
    await expect(page.locator('.sheet')).toContainText(`${p.title} (digital)`);
    await expect(page.locator('.sheet .needed'), `${p.slug} needs its digital "After they pay" note`).toHaveCount(0);
  }
});

// Joe, 2026-12-16: "pull that information from Stripe so it's consolidated so they can't drift"
test('a buy now price is its Stripe link’s, and a zine’s digital copy has its own button and link', { tag: '@gate' }, async ({ page }) => {
  desktopOnly();
  for (const p of content('shop/shop').products.filter((x) => x.action === 'buy' && x.checkout)) {
    await page.goto(`/shop/${p.slug}`);
    await expect(page.locator('.product .price')).toHaveText(stripeLinks[p.checkout].label);
    const buttons = page.locator('.checkout a.buy');
    if (!p.digital?.checkout) { await expect(buttons).toHaveCount(1); continue; }
    await expect(buttons).toHaveText([buyText(p.checkout, 'printed'), new RegExp(`^${buyText(p.digital.checkout, 'digital')}`)]);
    await expect(buttons.nth(1)).toHaveAttribute('href', p.digital.checkout);
  }
});

// Joe, 2026-12-16: the cart ("y"), and the menu shows it only once something is in it ("I just don't want to clutter
// the header")
test('the cart: added things check out together in one Stripe checkout, and the menu shows it only when full', { tag: '@gate' }, async ({ page }) => {
  desktopOnly();
  const zine = content('shop/shop').products.find((p) => p.action === 'buy' && !p.soldOut && p.digital?.checkout && cartable(p.checkout) && cartable(p.digital.checkout));
  test.skip(!zine, 'no zine with a printed and a digital copy the cart holds');
  await page.goto(`/shop/${zine.slug}`);
  await expect(page.locator('.cart-link')).toBeHidden();
  await page.getByRole('link', { name: 'add printed to cart' }).click();
  await page.getByRole('link', { name: 'add printed to cart' }).click();
  await page.getByRole('link', { name: /^add digital to cart/ }).click();
  await expect(page.getByText('✓ added.')).toBeVisible();
  await expect(page.locator('.cart-link')).toHaveText('cart (3)');
  expect(page.url(), 'an add button stays on the page').toContain(`/shop/${zine.slug}`);

  await page.goto('/cart');
  // the cart is the page you're on, not the shop (Joe, 2026-12-16: "the shop is still underlined like I'm on that page")
  await expect(page.locator('.topnav [aria-current="page"]')).toHaveText('cart (3)');
  await expect(page.locator('.topnav .cart-link .mark'), 'the underline is under cart').toBeVisible();
  await expect(page.locator('.topnav .mark'), 'and nowhere else').toHaveCount(1);
  const lines = page.locator('[data-cart-lines] .cart-line');
  await expect(lines).toHaveCount(2);
  const printed = stripeLinks[zine.checkout].cents;
  const digital = stripeLinks[zine.digital.checkout].cents;
  const dollars = (cents) => `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;
  await expect(page.locator('[data-cart-total]')).toHaveText(dollars(printed * 2 + digital));
  await page.getByRole('button', { name: `one less: ${zine.title}, printed` }).click();
  await page.getByRole('button', { name: `remove: ${zine.title}, digital` }).click();
  await expect(lines).toHaveCount(1);
  await expect(page.locator('[data-cart-total]')).toHaveText(dollars(printed));
  await expect(page.locator('.cart-link')).toHaveText('cart (1)');

  // the real route, which has no Stripe key in tests: the post reaches it (a page load the 404 page setting once sent
  // to the static files, which answered 405) and it sends the buyer back to say checkout didn't open
  await page.getByRole('button', { name: 'check out' }).click();
  await page.waitForURL('**/cart?failed=stripe&reason=no_key');
  await expect(page.locator('[data-cart-failed]')).toBeVisible();

  let sent;
  await page.route('**/api/checkout', (route) => {
    sent = new URLSearchParams(route.request().postData()).get('cart');
    return route.fulfill({ status: 303, headers: { location: '/cart/thanks?paid=cs_test_1' } });
  });
  await page.getByRole('button', { name: 'check out' }).click();
  await page.waitForURL('**/cart/thanks?paid=cs_test_1');
  expect(JSON.parse(sent)).toEqual([{ link: zine.checkout, qty: 1 }]);
  await expect(page.locator('.cart')).toContainText(zine.title);
  if (zine.thanks) await expect(page.locator('[data-notes]')).toContainText(zine.thanks.split('\n')[0]);
  await expect(page.locator('.cart-link'), 'paid for, so the cart is empty').toBeHidden();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

// only a paid checkout empties the cart: Stripe's return carries ?paid=, so someone who opens /cart/thanks from
// history or a shared link keeps what they'd added
test('the cart thank-you page empties the cart only after paying', { tag: '@gate' }, async ({ page }) => {
  desktopOnly();
  const kit = content('shop/shop').products.find((p) => p.action === 'buy' && !p.soldOut && cartable(p.checkout));
  test.skip(!kit, 'nothing the cart holds');
  await page.goto(`/shop/${kit.slug}`);
  await page.locator(`a[data-cart-add="${kit.checkout}"]`).click();
  await expect(page.locator('.cart-link')).toBeVisible();
  await page.goto('/cart/thanks');
  await expect(page.locator('[data-order]')).toBeHidden();
  await expect(page.locator('.cart-link'), 'not paid, so the cart stays').toBeVisible();
  await page.goto('/cart/thanks?paid=cs_test_1');
  await expect(page.locator('[data-order]')).toContainText(kit.title);
  await expect(page.locator('.cart-link')).toBeHidden();
  await page.reload();
  await expect(page.locator('[data-order]'), 'a reload still shows the order').toContainText(kit.title);
});

test('the bibliography links every book', { tag: '@gate' }, async ({ page }) => {
  desktopOnly();
  await page.goto('/bibliography');
  const books = page.locator('.biblio li');
  expect(await books.count()).toBeGreaterThan(0);
  const unlinked = await books.evaluateAll((lis) => lis.filter((li) => !li.querySelector('a[href^="https://"]')).map((li) => li.textContent));
  expect(unlinked).toEqual([]);
});

// contact page round 1: "c", the back of a postcard in place of the plain wide box
test('contact ends on the back of a postcard that holds all her words, with her name, PO box (or town) and email on its lines', async ({ page }) => {
  await page.goto('/contact');
  const card = page.locator('.postcard');
  await expect(card.locator('.pb-msg .writing')).not.toBeEmpty();
  const site = content('settings/site');
  // her PO box, a line each, in place of her town once it's set (Joe, 2026-12-16)
  const box = site.poBox?.split('\n').map((l) => l.trim()).filter(Boolean) ?? [];
  for (const line of [site.name, ...(box.length ? box : [site.place]), site.email]) await expect(card.locator('.pb-to')).toContainText(line);
  await expect(card.locator('.pb-to a[href^="mailto:"]')).toHaveCount(1);
  // a longer message makes the card taller instead of running off it
  const spills = await card.evaluate((el) => {
    const writing = el.querySelector('.pb-msg .writing');
    for (const p of [...writing.children]) writing.append(p.cloneNode(true), p.cloneNode(true));
    return [...el.querySelectorAll('.pb-msg, .pb-to')].some((part) => part.getBoundingClientRect().bottom > el.getBoundingClientRect().bottom + 1);
  });
  expect(spills).toBe(false);
});

test('the postcards page shows the how-to example, front and back', async ({ page }) => {
  await page.goto('/postcards');
  await expect(page.locator('.pc-example.front')).toBeVisible();
  await expect(page.locator('.pc-example.back')).toBeVisible();
});

test('series pages are clean tiles that show each piece whole, and link to where to buy', async ({ page }) => {
  desktopOnly();
  await page.goto('/work');
  const seriesPaths = await page.locator('a[href^="/work/"]:not([href*="#"]):not([href="/work/everything"])').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
  expect(seriesPaths.length).toBeGreaterThan(0);
  for (const path of seriesPaths) {
    await page.goto(path);
    // Pearl: "I like clean tiles like on my original site for detail views of pieces", not the notebook
    await expect(page.locator('[data-book]'), path).toHaveCount(0);
    const cropped = await page.locator('.tiles img').evaluateAll((imgs) => imgs.filter((img) => getComputedStyle(img).objectFit !== 'contain').map((img) => img.src));
    expect(cropped, `${path}: pieces shown whole`).toEqual([]);
  }
  // "When you click on one, can you take it to the store page to buy?"
  await page.goto('/work/digital-illustrations');
  await expect(page.locator('p.shop-link a')).toHaveAttribute('href', '/shop/custom-pet-portrait');
  await page.goto('/work/portraits');
  await page.locator('p.shop-link a').click();
  await expect(page).toHaveURL(/\/shop#shoots$/);
  await expect(page.locator('#shoots')).toBeInViewport();
});

// "I love the notebook", "I like the scroll hijacking": scrolling turns its pages, and tabbing to a
// page that isn't open scrolls the notebook to where that page lies face up
// "the notebook is kind of small on the page ... for larger screens, resize elements so they fit a little bit better"
test('on a big screen the home notebook scales up, centred and whole on the screen', async ({ page }) => {
  desktopOnly();
  await page.setViewportSize({ width: 2560, height: 1440 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.evaluate(() => scrollTo(0, document.querySelector('.book').getBoundingClientRect().top + scrollY + innerHeight));
  const box = await page.locator('.book .nb').first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { width: r.width, left: r.left, right: innerWidth - r.right, top: r.top, bottom: innerHeight - r.bottom };
  });
  expect(box.width).toBeGreaterThan(1500);
  expect(Math.abs(box.left - box.right), 'centred').toBeLessThan(4);
  expect(Math.min(box.top, box.bottom), 'on the screen top to bottom').toBeGreaterThan(0);
});

test('the home notebook turns its pages with the scroll, and opens to a page tabbed into', async ({ page }) => {
  desktopOnly();
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-book-live');
  const leaves = page.locator('[data-book] .leaf');
  const turn = (i) => leaves.nth(i).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m11);
  expect(await turn(0), 'first page lies flat before scrolling').toBeCloseTo(1);
  await page.locator('[data-book]').evaluate((book) => scrollTo(0, book.getBoundingClientRect().bottom + scrollY - innerHeight));
  const lastTurning = (await leaves.count()) - 2;
  await expect.poll(() => turn(lastTurning), 'every page but the last has turned').toBeCloseTo(-1);

  await page.evaluate(() => scrollTo(0, 0));
  const link = page.locator('[data-book] .leaf .back a').last();
  await link.focus();
  await expect.poll(() => link.evaluate((a) => {
    const r = a.getBoundingClientRect();
    return a.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  }), 'the tabbed-to link is face up on screen').toBe(true);
});

// "I want to be able to control it as it swipes around" (Joe, DECISIONS.md 2026-12-20, pick A): a page grabbed and
// dragged follows the pointer, holds still when it does, and lands only on letting go, past halfway or flicked
test('a page of the home notebook can be grabbed and dragged over', async ({ page }) => {
  desktopOnly();
  await useVirtualTime(page);
  // letting go settles with a smooth scroll, which runs on the real clock: here it jumps, so every machine sees the same page
  await page.addInitScript(() => {
    const scroll = window.scrollTo.bind(window);
    window.scrollTo = (...args) => (typeof args[0] === 'object' ? scroll({ ...args[0], behavior: 'instant' }) : scroll(...args));
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.until(async () => (await page.locator('html').getAttribute('data-book-live')) !== null, 'the notebook pins');
  const book = page.locator('[data-book]');
  const spread = () => book.getAttribute('data-spread');
  await book.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY));
  await page.until(async () => (await spread()) === '0', 'the notebook lies open at its first spread');
  const nb = await page.locator('[data-book] .nb').boundingBox();
  const spine = nb.x + nb.width / 2, y = nb.y + nb.height * 0.4;
  // how far over the first leaf is: 1 lying flat, -1 turned over, 0 standing up at the spine
  const lean = () => page.locator('[data-book] .leaf').first().evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m11);
  const settle = () => page.advance(100);

  // grab the right page three quarters out and drag the spot grabbed to the spine: the page stands up there
  await page.mouse.move(spine + nb.width * 0.375, y);
  await page.mouse.down();
  await page.mouse.move(spine + nb.width * 0.2, y, { steps: 4 });
  await page.mouse.move(spine, y, { steps: 4 });
  // the page is drawn from the scroll, whose event comes on the browser's own rendering step: wait for it, not a time
  await page.until(async () => Math.abs(await lean()) < 0.15, 'standing up, under the pointer at the spine');
  // held still, it stays put
  await page.advance(1000);
  expect(Math.abs(await lean()), 'holds still while the pointer does').toBeLessThan(0.15);
  // back where it was grabbed, it lies back down; and let go short of halfway, it stays there
  await page.mouse.move(spine + nb.width * 0.3, y, { steps: 6 });
  await page.advance(200);
  await page.mouse.up();
  await page.until(async () => (await lean()) > 0.99, 'let go short of halfway: falls back flat');
  expect(await spread(), 'and the first spread lies open').toBe('0');

  // dragged past halfway and let go: it turns over
  await page.mouse.move(spine + nb.width * 0.375, y);
  await page.mouse.down();
  await page.mouse.move(spine - nb.width * 0.15, y, { steps: 10 });
  await page.advance(200);
  await page.mouse.up();
  await page.until(async () => (await spread()) === '1', 'let go past halfway: the page turns over');

  // the left page grabbed and dragged right brings it back
  await page.mouse.move(spine - nb.width * 0.375, y);
  await page.mouse.down();
  await page.mouse.move(spine + nb.width * 0.2, y, { steps: 10 });
  await page.advance(200);
  await page.mouse.up();
  await page.until(async () => (await spread()) === '0', 'dragged back: the page lies back');

  // where a scroll stops: the moment a page lands, at the very edge of the still stretch. A press there picks up the
  // next page ("Nothing's happening", Joe, 2026-12-20: every drag there was refused)
  await book.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY + (0.7997 / ((el.querySelectorAll('.leaf').length - 1) * 1.08)) * (el.offsetHeight - innerHeight)));
  await settle();
  await page.mouse.move(spine + nb.width * 0.375, y);
  await page.mouse.down();
  await page.mouse.move(spine - nb.width * 0.15, y, { steps: 10 });
  await page.advance(200);
  await page.mouse.up();
  await page.until(async () => (await spread()) === '2', 'dragged from where a scroll stops: the next page turns');
  await book.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY));
  await page.until(async () => (await spread()) === '0', 'back at the first spread');

  // a quick flick a little way over turns it
  await page.mouse.move(spine + nb.width * 0.375, y);
  await page.mouse.down();
  for (const at of [0.34, 0.3, 0.25]) {
    await page.advance(16);
    await page.mouse.move(spine + nb.width * at, y);
  }
  await page.mouse.up();
  await page.until(async () => (await spread()) === '1', 'a flick turns the page');

  // a drag that starts on a link doesn't follow it; a plain click on one still does
  const link = page.locator('[data-book] .leaf .back a[href]').first();
  const box = await link.boundingBox();
  const href = await link.getAttribute('href');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 6 });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
  await page.advance(200);
  await page.mouse.up();
  await settle();
  expect(new URL(page.url()).pathname, 'a drag is no click').toBe('/');
  await link.click();
  await page.until(async () => new URL(page.url()).pathname === new URL(href, page.url()).pathname, 'a click follows the link');
});

// a press dragged up off the notebook (selecting her words, say) and let go there ended no grab, and the next
// hover across the notebook turned the page with no button held (review, 2026-12-20)
test('a press let go off the home notebook never turns a page on a later hover', async ({ page }) => {
  desktopOnly();
  await useVirtualTime(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.until(async () => (await page.locator('html').getAttribute('data-book-live')) !== null, 'pin');
  const book = page.locator('[data-book]');
  await book.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY));
  await page.advance(300);
  const nb = await page.locator('[data-book] .nb').boundingBox();
  const spine = nb.x + nb.width / 2, y = nb.y + nb.height * 0.4;
  // a grab turns the page by moving the scroll, at once: read that, not the page drawn from it a frame later
  const before = await page.evaluate(() => scrollY);
  await page.mouse.move(spine + nb.width * 0.375, y);
  await page.mouse.down();
  await page.mouse.move(spine + nb.width * 0.375 + 2, nb.y - 30, { steps: 5 }); // up and off the notebook
  await page.mouse.up();
  await page.mouse.move(spine + nb.width * 0.375, y, { steps: 5 }); // back over the page, no button held
  await page.mouse.move(spine, y, { steps: 8 });
  expect(await page.evaluate(() => scrollY), 'the page lies where it was').toBe(before);
});

// the same with a finger on a tablet: across is the notebook's (touch-action: pan-y), up and down still scrolls
test('a finger drags a page of the home notebook over on a tablet', async ({ browser, baseURL }) => {
  desktopOnly();
  const context = await browser.newContext({ baseURL, viewport: { width: 1180, height: 820 }, hasTouch: true });
  const page = await context.newPage();
  await useVirtualTime(page);
  await page.addInitScript(() => {
    const scroll = window.scrollTo.bind(window);
    window.scrollTo = (...args) => (typeof args[0] === 'object' ? scroll({ ...args[0], behavior: 'instant' }) : scroll(...args));
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.until(async () => (await page.locator('html').getAttribute('data-book-live')) !== null, 'the notebook pins');
  const book = page.locator('[data-book]');
  await book.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY));
  await page.until(async () => (await book.getAttribute('data-spread')) === '0', 'the notebook lies open at its first spread');
  const nb = await page.locator('[data-book] .nb').boundingBox();
  const spine = nb.x + nb.width / 2, y = nb.y + nb.height * 0.4;
  // a real finger, through the browser's own touch input
  const cdp = await context.newCDPSession(page);
  const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', spine + nb.width * 0.375);
  for (let i = 1; i <= 12; i++) {
    await touch('touchMove', spine + nb.width * (0.375 - 0.5 * (i / 12)));
    await page.advance(16);
  }
  await page.advance(200);
  await touch('touchEnd');
  await page.until(async () => (await book.getAttribute('data-spread')) === '1', 'a finger drag turns the page');
  await context.close();
});

// "keep the typewriter and the collage on phones"; "the typewriter stays a sensible size on tablets"
test('the typewriter shows on phones and stays a sensible size on tablets', async ({ page }, info) => {
  const sizes = info.project.name === 'phone' ? [null] : [{ width: 740, height: 900 }, { width: 1024, height: 768 }];
  for (const size of sizes) {
    if (size) await page.setViewportSize(size);
    await page.goto('/');
    const box = await page.locator('.typewriter').boundingBox();
    expect(box, 'typewriter shows').not.toBeNull();
    expect(box.height / page.viewportSize().height, `typewriter share of the screen at ${page.viewportSize().width}px`).toBeLessThanOrEqual(0.6);
  }
});

test('with reduced motion the home page stands still and the notebook reads as stacked pages', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await useVirtualTime(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).not.toHaveAttribute('data-book-live');
  await expect(page.locator('.stacked').first()).toBeVisible();
  for (let y = 0; y < await page.evaluate(() => document.documentElement.scrollHeight); y += 600) {
    await page.evaluate((to) => scrollTo(0, to), y);
    await page.advance(100);
  }
  const moving = await page.evaluate(() => [
    // on the fake clock an animation waits paused for the clock to move it, so any that hasn't ended counts
    ...document.getAnimations().filter((a) => a.playState !== 'finished' && a.playState !== 'idle').map((a) => `${a.constructor.name} on ${a.effect?.target?.className}`),
    ...[...document.querySelectorAll('[data-drift]')].filter((el) => el.style.translate).map((el) => `drifted: ${el.getAttribute('src')}`),
  ]);
  expect(moving).toEqual([]);
});

// "Can you read the text off of those poems ... so screen readers can read them?": every picture in the poetry
// series carries its words under its tile, in the page's text
test('every poem picture has its words on the page', async ({ page }) => {
  desktopOnly();
  for (const slug of ['dirty-kiss', 'blackout-poems']) {
    await page.goto(`/work/${slug}`);
    const tiles = page.locator('.tiles > li');
    const n = await tiles.count();
    expect(n, slug).toBeGreaterThan(0);
    await expect(page.locator('.tiles details.words'), slug).toHaveCount(n);
    await page.locator('.tiles details.words summary').first().click();
    await expect(page.locator('.tiles details.words p').first(), slug).toBeVisible();
  }
});

// "a random quote with a random work of her art ... like 25 quotes", and (2026-12-11) "only shows the collage
// rectangle collage photos ... rectangles and not blobs". The lines are hers to edit (Site details), so the deck holds
// every one of them, however many she keeps.
test('the oracle draws from all her lines and only her rectangular collages', async ({ page }) => {
  desktopOnly();
  await page.goto('/');
  const art = await page.locator('[data-oracle] template[data-art]').evaluate((t) => [...t.content.querySelectorAll('a')].map((a) => [a.getAttribute('href'), a.querySelector('img').getAttribute('src')]));
  const quotes = await page.locator('[data-oracle] template[data-quotes]').evaluate((t) => t.content.querySelectorAll('figcaption').length);
  expect(quotes).toBe(content('settings/site').oracle.length);
  expect(art.length).toBeGreaterThanOrEqual(10);
  expect(new Set(art.map(([href]) => href)), 'series it draws from').toEqual(new Set(['/work/collages']));
  expect(art.map(([, src]) => src), 'the flower cut out of its paper').not.toContain('/kit/collage-flower-bw.webp');
});

// her own product descriptions from the old store, word for word, paragraphs kept
test('every product shows its description', async ({ page }) => {
  desktopOnly();
  await page.goto('/shop/boudoir-portraits');
  const { description } = content('shop/shop').products.find((p) => p.slug === 'boudoir-portraits');
  for (const paragraph of description.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean)) {
    await expect(page.getByText(paragraph, { exact: true })).toBeVisible();
  }
  // one she hasn't written yet says so, and only that one (a new product, like the custom commission, 2026-12-16)
  for (const p of content('shop/shop').products) {
    const html = readFileSync(join(dist, `shop/${p.slug}.html`), 'utf8');
    expect(html.includes('description needed'), p.slug).toBe(!p.description);
  }
});

// Joe: "I need to have like something peeking up so it's clear that you scroll down and you see more on
// the site". The notebook shows above the fold on short, tall and huge screens alike. Not on a window under 768px tall:
// there the header and typewriter fill it, and the gap below the desk ("on all size it overlaps", Joe, 2026-12-12) wins
// One test per window: each loads the image-heavy home page, and eight loads in one test used most of its 30 s
// on a quiet runner and all of it on a busy one (the nightly of 2026-12-20).
for (const size of [{ width: 1250, height: 765 }, { width: 1366, height: 768 }, { width: 1512, height: 800 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 1258, height: 1360 }, { width: 1512, height: 1600 }, { width: 2560, height: 1440 }]) {
  test(`the home notebook peeks up above the fold at ${size.width}x${size.height}`, async ({ page }) => {
    desktopOnly();
    await page.setViewportSize(size);
    await page.goto('/', { waitUntil: 'networkidle' });
    const { peek, clear } = await page.evaluate(() => {
      const top = document.querySelector('[data-book] .nb').getBoundingClientRect().top;
      const lowest = Math.max(...[...document.querySelectorAll('.desk .obj, .desk .machine')].map((el) => el.getBoundingClientRect().bottom));
      return { peek: innerHeight - top, clear: document.querySelector('.book').getBoundingClientRect().top - lowest };
    });
    expect(peek, 'the notebook above the fold').toBeGreaterThanOrEqual(40);
    // and clear red between the desk's lowest piece and the notebook ("can you add more of a seperation here?", Joe, 2026-12-12)
    expect(clear, 'red between the desk and the notebook').toBeGreaterThanOrEqual(24);
  });
}

// "the above the fold section to take up the full width of the page", on plain red with die-cut stickers,
// spread out over the whole width; the rest stays in the column. Every link and its label whole on screen,
// uncovered, and never behind the nav's words
// one test per window, for the same reason as the peek test above
for (const size of [{ width: 2560, height: 1400 }, { width: 1440, height: 900 }, { width: 1470, height: 830 }, { width: 1320, height: 850 }, { width: 1280, height: 800 }, { width: 1220, height: 800 }]) {
  test(`the home desk runs wall to wall with every link and label on screen and clear at ${size.width}x${size.height}`, async ({ page }) => {
    desktopOnly();
    await page.setViewportSize(size);
    await page.goto('/', { waitUntil: 'networkidle' });
    const problems = await page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const hit = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      const desk = document.querySelector('.desk');
      const out = [];
      if (Math.round(box(desk).width) !== innerWidth || box(desk).top > 0) out.push('desk is not wall to wall from the top');
      const links = [...desk.querySelectorAll('.obj')];
      if (links.length !== 8) out.push(`${links.length} links`);
      for (const el of desk.querySelectorAll('.obj, .slip')) {
        const r = box(el);
        if (r.left < 0 || r.right > innerWidth) out.push(`off screen: ${el.textContent.trim()}`);
      }
      for (const slip of desk.querySelectorAll('.slip')) {
        // a label below the fold is checked where it scrolls into view
        slip.scrollIntoView({ block: 'center' });
        const r = box(slip);
        if (!slip.closest('.obj').contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) out.push(`label covered: ${slip.textContent}`);
      }
      scrollTo(0, 0);
      for (const word of document.querySelectorAll('.site-head .bar, .topnav a')) for (const o of [...links, ...desk.querySelectorAll(':scope > .deco')])
        if (getComputedStyle(o).display !== 'none' && hit(box(word), box(o.querySelector(':scope > img, .photo') ?? o))) out.push(`"${word.textContent.trim()}" behind ${o.getAttribute('href') ?? 'a jewel'}`);
      const column = box(document.querySelector('main'));
      const next = desk.nextElementSibling;
      if (next && (box(next).left < column.left - 1 || box(next).right > column.right + 1)) out.push('the page under the desk leaves the column');
      return out;
    });
    expect(problems).toEqual([]);
  });
}

// A picture still on its way holds its place on the desk: at the window's right edge an unloaded photo had no width, so
// its label sat on "the postcard project" until the photo came (the nightly of 2026-12-25 caught it in between)
test('every desk piece takes up its full size before its picture arrives', async ({ page }) => {
  desktopOnly();
  await page.route('**/kit/**', (route) => (route.request().resourceType() === 'image' ? route.abort() : route.continue()));
  await page.goto('/');
  const short = await page.evaluate(() => [...document.querySelectorAll('.desk .obj')]
    .filter((el) => el.querySelector(':scope > img, .photo').offsetWidth !== el.offsetWidth).map((el) => el.textContent.trim()));
  expect(short).toEqual([]);
});

// "a": her digital garden is /about's last spread, her notes and poems linking out in a new tab, and old links land on it
test('the digital garden is the last spread on /about', async ({ page, request }) => {
  desktopOnly();
  await page.goto('/about#garden');
  const garden = page.locator('#garden');
  const spread = content('pages/about').sections.find((s) => s.anchor === 'garden');
  await expect(garden.getByRole('heading', { name: spread.left.match(/^#+ (.+)$/m)[1] })).toBeAttached();
  await expect(garden.locator('.cards li')).toHaveCount(spread.leftCards.length + spread.rightCards.length);
  await expect(garden.locator('.writing li a')).toHaveCount((spread.right.match(/^[*-] /gm) ?? []).length);
  for (const a of await garden.locator('a').all()) await expect(a).toHaveAttribute('target', '_blank');
  const r = await request.get('/diggarden', { maxRedirects: 0 });
  expect(r.headers().location).toMatch(/\/about#garden$/);
});

// a product's shelf: up to 3 other products with a photo on the same shelf (things to buy or ask about, or shoots), in
// her order, or the other shelf's if it has none
const shelfTitle = { buy: 'more zines, downloads and commissions', book: 'more shoots' };
const shelfOf = (slug) => {
  const all = content('shop/shop').products;
  const sh = (x) => (x.action === 'book' ? 'book' : 'buy');
  const own = sh(all.find((x) => x.slug === slug));
  const others = all.filter((x) => x.image && x.slug !== slug);
  const shelf = others.some((x) => sh(x) === own) ? own : own === 'buy' ? 'book' : 'buy';
  return { title: shelfTitle[shelf], links: others.filter((x) => sh(x) === shelf).slice(0, 3).map((x) => `/shop/${x.slug}`) };
};
// "1a, 2d": more of her pictures as small frames under a product's photo that swap into it, and the row below
// shows the product's own shelf, photos whole ("Show the photos whole, yes")
test('a product page shows its other pictures and its own shelf', async ({ page }) => {
  const products = content('shop/shop').products;
  // the strip is the product photo plus its examples; stepping to the third frame takes two examples
  const strip = products.find((p) => p.image && p.examples?.length >= 2);
  const plain = products.find((p) => !p.examples?.length);
  test.skip(!strip || !plain, 'her shop needs a product with 2+ extra photos and one with none');
  await page.goto(`/shop/${strip.slug}`);
  const frames = page.locator('[data-strip] a');
  const count = await frames.count();
  expect(count).toBeGreaterThan(1);
  await expect(page.locator('[data-strip-count]')).toHaveText(`1 of ${count}`);
  const main = page.locator('[data-strip-main] img.work');
  const before = await main.evaluate((img) => img.currentSrc);
  await frames.nth(2).click();
  await expect(page).toHaveURL(new RegExp(`/shop/${strip.slug}$`));
  await expect(main).not.toHaveJSProperty('currentSrc', before);
  await expect(frames.nth(2)).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('[data-strip-count]')).toHaveText(`3 of ${count}`);
  // Joe: "it keeps changing its height": the big frame holds one shape, so stepping through never moves the strip,
  // and the arrows beside the strip step through the pictures
  const stripTop = () => page.locator('[data-strip]').evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
  const top = await stripTop();
  for (let i = 3; i < count; i++) {
    await page.locator('[data-strip-step="1"]').click();
    await expect(page.locator('[data-strip-count]')).toHaveText(`${i + 1} of ${count}`);
    expect(await stripTop()).toBe(top);
  }
  await expect(page.locator('[data-strip-step="1"]')).toBeDisabled();
  // a phone doesn't scroll sideways because of the strip
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  const related = () => page.locator('.covers a').evaluateAll((as) => as.map((a) => new URL(a.href).pathname));
  const stripShelf = shelfOf(strip.slug);
  await expect(page.getByRole('heading', { name: stripShelf.title })).toBeAttached();
  expect(await related()).toEqual(stripShelf.links);
  for (const img of await page.locator('.covers img.work').all()) await expect(img).toHaveCSS('object-fit', 'contain');

  await page.goto(`/shop/${plain.slug}`);
  const plainShelf = shelfOf(plain.slug);
  await expect(page.getByRole('heading', { name: plainShelf.title })).toBeAttached();
  expect(await related()).toEqual(plainShelf.links);
  await expect(page.locator('[data-strip]'), 'no examples, no strip').toHaveCount(0);
});

// the desk's links are typed into Desk.astro, not the CMS: if a series is renamed or removed, its desk link must not 404
test('every desk link opens a page', { tag: '@gate' }, async ({ page, request }) => {
  desktopOnly();
  await page.goto('/');
  for (const href of await page.locator('.desk .obj').evaluateAll((els) => els.map((a) => a.getAttribute('href'))))
    expect((await request.get(href)).status(), href).toBe(200);
});

// The picky review Joe approved ("y", DECISIONS.md 2026-12-28): a label on the home desk never lies on another piece's
// picture ("the postcard project" hid her face), and the notebook shows prints and covers whole (a zine lost the foot of its g)
for (const width of [1200, 1512, 1920]) {
  test(`at ${width}px no desk label covers another piece's picture`, async ({ page }) => {
    desktopOnly();
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const covered = await page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const meet = (a, b) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
      const pieces = [...document.querySelectorAll('.desk .obj')];
      return pieces.flatMap((a) => pieces.filter((b) => b !== a && b.matches('.print') && meet(box(a.querySelector('.slip')), box(b.querySelector('.photo > img:not(.t)'))))
        .map((b) => `${a.innerText.trim()} covers ${b.innerText.trim()}`));
    });
    expect(covered).toEqual([]);
  });
}
test('the home notebook’s prints and covers show whole, on a tablet too', async ({ page }) => {
  desktopOnly();
  for (const size of [{ width: 1512, height: 800 }, { width: 820, height: 1180 }]) {
    await page.setViewportSize(size);
    await page.goto('/');
    const cut = await page.evaluate(() => [...document.querySelectorAll('.book :is(.mini-cut, .mini-print, .big .cover-link, .rest .cover-link) img:not(.t)')]
      .filter((img) => Math.abs(img.offsetWidth / img.offsetHeight / (img.getAttribute('width') / img.getAttribute('height')) - 1) > 0.04)
      .map((img) => img.getAttribute('src')));
    expect(cut, `${size.width}px`).toEqual([]);
  }
});
