// Pearl's analytics events (public/analytics.js, cart.js, scrapbook.js): what's popular, the store's funnel and
// abandoned carts, and what breaks. Joe, 2026-12-16: "I want to get a view of what's popular and how people are using
// the site easily", "track abandoned carts", "see if there's anything that's going wrong on the site".
// fixtures.mjs answers Plausible's script with nothing, so the events stay queued in window.plausible.q to read.
import { test, expect } from './fixtures.mjs';

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'Chromium on the desktop, once'));

const sent = async (page, name) => {
  await page.waitForFunction((n) => window.plausible.q?.some((a) => a[0] === n), name);
  return page.evaluate((n) => window.plausible.q.filter((a) => a[0] === n).map((a) => a[1].props), name);
};
const names = (page) => page.evaluate(() => (window.plausible.q ?? []).map((a) => a[0]));
// a click is counted whether or not it leaves the page; held here so the queue can be read after it
const holdLinks = (page) => page.evaluate(() => addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); }, true));
// what the cart page knows can be bought, to fill the cart with
const cartWith = async (page, qty) => {
  await page.goto('/cart');
  const link = await page.locator('[data-cart-page]').evaluate((el) => Object.keys(JSON.parse(el.dataset.items))[0]);
  await page.evaluate(([l, q]) => localStorage.setItem('pearl-cart', JSON.stringify([{ link: l, qty: q }])), [link, qty]);
};

test('product, series and contact clicks say which one', async ({ page }) => {
  await page.goto('/shop');
  await holdLinks(page);
  await page.locator('main a[href="/shop/gift-card"]').first().click();
  expect(await sent(page, 'Product Click')).toEqual([{ product: 'gift-card', path: '/shop' }]);
  await page.goto('/work');
  await holdLinks(page);
  await page.locator('main a[href="/work/collages"]').first().click();
  expect(await sent(page, 'Series Click')).toEqual([{ series: 'collages', path: '/work' }]);
  await page.goto('/shop/dreamy-headshots');
  await holdLinks(page);
  await page.getByRole('link', { name: 'Book a shoot' }).click();
  expect(await sent(page, 'Book a Shoot')).toEqual([{ product: 'dreamy-headshots', path: '/shop/dreamy-headshots' }]);
});

test('buy now and add to cart count the product and its format', async ({ page }) => {
  await page.goto('/shop/gift-card');
  await holdLinks(page);
  await page.locator('main a.buy').first().click();
  expect(await sent(page, 'Buy Click')).toEqual([{ product: 'gift-card', path: '/shop/gift-card' }]);
  await page.goto('/shop/and-still-we-bloom-zine');
  await page.locator('main a.buy[data-cart-add]').first().click();
  const [added] = await sent(page, 'Add to Cart');
  expect(added.product).toBe('and-still-we-bloom-zine');
  expect(await names(page)).not.toContain('Buy Click');
});

test('the cart counts checkouts, removals, returns from Stripe and failures', async ({ page }) => {
  await cartWith(page, 2);
  await page.goto('/cart');
  await page.locator('[data-cart-page] form').evaluate((f) => f.addEventListener('submit', (e) => e.preventDefault()));
  await page.getByRole('button', { name: 'check out' }).click();
  const [checkout] = await sent(page, 'Checkout Click');
  expect(checkout.items).toBe(2);
  expect(checkout.total).toMatch(/^\$\d/);
  await page.getByRole('button', { name: /^remove:/ }).click();
  expect(await sent(page, 'Remove from Cart')).toHaveLength(1);

  // Stripe's cancel_url (src/lib/cart.js): counted once, then the mark comes off the address
  await cartWith(page, 1);
  await page.goto('/cart?returned');
  expect((await sent(page, 'Checkout Abandoned'))[0].items).toBe(1);
  await expect(page).toHaveURL(/\/cart$/);
  await page.reload();
  expect(await names(page)).not.toContain('Checkout Abandoned');

  await page.goto('/cart?failed=stripe&reason=resource_missing');
  expect(await sent(page, 'Checkout Failed')).toEqual([{ why: 'stripe', reason: 'resource_missing', path: '/cart' }]);
});

test('a purchase is counted once, from the cart or a buy now link', async ({ page }) => {
  await cartWith(page, 3);
  await page.goto('/cart/thanks?paid=cs_test');
  const [order] = await sent(page, 'Purchase');
  expect(order).toMatchObject({ items: 3, via: 'cart' });
  await page.reload();
  expect(await names(page)).not.toContain('Purchase');

  await page.goto('/shop/gift-card/thanks');
  expect(await sent(page, 'Purchase')).toEqual([{ product: 'gift-card', via: 'buy now', path: '/shop/gift-card/thanks' }]);
  await page.reload();
  expect(await names(page)).not.toContain('Purchase');
});

test('each piece opened or stepped to in the viewer is counted', async ({ page }) => {
  await page.goto('/work/collages');
  await page.locator('[data-gallery] a[data-piece]').first().click();
  await expect(page.locator('dialog.viewer')).toBeVisible();
  await page.locator('dialog.viewer .next').click();
  await page.waitForFunction(() => window.plausible.q.filter((a) => a[0] === 'Piece View').length === 2);
  expect((await sent(page, 'Piece View')).map((p) => p.piece)).toEqual(['/work/collages#1', '/work/collages#2']);
});

test('a picture or script that fails to load is reported, once a page', async ({ page }) => {
  await page.route('**/kit/**', (route) => route.abort());
  await page.goto('/work/collages');
  const failed = await sent(page, 'Asset Failed');
  expect(failed).toHaveLength(1);
  expect(failed[0]).toMatchObject({ kind: 'image', src: expect.stringContaining('/kit/') });

  await page.unroute('**/kit/**');
  await page.route('**/_astro/scrapbook*', (route) => route.fulfill({ status: 404 }));
  await page.goto('/work/collages');
  expect(await sent(page, 'Asset Failed')).toEqual([expect.objectContaining({ kind: 'script', src: expect.stringContaining('scrapbook') })]);
});

test('an error while the page sets itself up is reported', async ({ page }) => {
  // thrown by the first script after analytics.js, before the page's own scripts run
  await page.route('**/*', async (route) => {
    if (!route.request().url().includes('/_astro/placement')) return route.fallback();
    await route.fulfill({ contentType: 'application/javascript', body: 'throw new Error("broken on load")' });
  });
  await page.goto('/');
  const [error] = await sent(page, 'JS Error');
  expect(error.message).toContain('broken on load');
});

test('a page opened inside Pearl\'s editor leaves her browser out of the analytics', async ({ page }) => {
  await page.goto('/admin/index.html');
  // the editor frames her pages from the same site; a plain frame of one stands in for it
  await page.evaluate(() => new Promise((done) => {
    const frame = Object.assign(document.createElement('iframe'), { src: '/about' });
    frame.addEventListener('load', done);
    document.body.append(frame);
  }));
  expect(await page.evaluate(() => localStorage.getItem('plausible_ignore'))).toBe('true');
  await page.evaluate(() => localStorage.removeItem('plausible_ignore'));
  await page.goto('/about');
  expect(await page.evaluate(() => localStorage.getItem('plausible_ignore'))).toBeNull();
});
