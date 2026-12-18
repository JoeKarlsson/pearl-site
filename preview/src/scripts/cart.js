// The cart (DECISIONS.md, 2026-12-16), kept in this browser, so there's no account. A plain blocking script in
// <head>: it flags the page before the first paint, so the menu's "cart" is there from the start when something is
// in the cart and missing while it's empty (Joe: "I just don't want to clutter the header"); the rest waits for the
// page. The add buttons, the cart page and its thank-you page are set up here; src/lib/cart.js says what can go in.
(() => {
  const KEY = 'pearl-cart';
  const PAID = 'pearl-cart-paid';
  const MAX_QTY = 10;
  const dollars = (cents) => `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;
  const totalOf = (cart, items) => dollars(cart.reduce((sum, l) => sum + items[l.link].cents * l.qty, 0));
  // what an analytics event says about a cart (analytics.js)
  const sizeOf = (cart, items) => ({ items: cart.reduce((sum, l) => sum + l.qty, 0), total: totalOf(cart, items) });
  const read = (store = localStorage, key = KEY) => {
    try {
      const cart = JSON.parse(store.getItem(key) ?? '[]');
      return Array.isArray(cart) ? cart : [];
    } catch (err) {
      console.warn('cart not read:', err);
      return [];
    }
  };
  const flag = (cart) => {
    const n = cart.reduce((sum, line) => sum + line.qty, 0);
    if (n) document.documentElement.dataset.cart = String(n);
    else delete document.documentElement.dataset.cart;
    for (const el of document.querySelectorAll('[data-cart-count]')) el.textContent = n ? `cart (${n})` : 'cart';
  };
  const write = (cart) => {
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (err) { console.warn('cart not kept:', err); }
    flag(cart);
  };
  flag(read());
  // changed in another tab, or this page put back from the back-forward cache (back from Stripe's checkout)
  addEventListener('storage', (ev) => { if (ev.key === KEY) flag(read()); });
  addEventListener('pageshow', (ev) => { if (ev.persisted) flag(read()); });

  // a product page's add button is its Stripe link, so without this script it still buys that one thing
  const addButtons = () => {
    for (const button of document.querySelectorAll('[data-cart-add]')) {
      button.addEventListener('click', (ev) => {
        ev.preventDefault();
        const cart = read();
        const line = cart.find((l) => l.link === button.dataset.cartAdd);
        if (line) line.qty = Math.min(line.qty + 1, MAX_QTY);
        else cart.push({ link: button.dataset.cartAdd, qty: 1 });
        write(cart);
        track('Add to Cart', { product: location.pathname.split('/')[2], format: button.dataset.buyFormat });
        const added = button.closest('.checkout')?.querySelector('[data-cart-added]');
        if (added) added.hidden = false;
      });
    }
  };

  const fill = (template, line, item) => {
    const row = template.content.firstElementChild.cloneNode(true);
    const img = row.querySelector('img');
    if (item.image) img.src = item.image;
    else img.remove();
    row.querySelector('[data-title]').textContent = item.title;
    const format = row.querySelector('[data-format]');
    if (item.format) format.textContent = item.format;
    else format.remove();
    row.querySelector('[data-qty]').textContent = String(line.qty);
    row.querySelector('[data-cost]').textContent = dollars(item.cents * line.qty);
    return row;
  };

  const cartPage = (page) => {
    const items = JSON.parse(page.dataset.items);
    const template = page.querySelector('template');
    const list = page.querySelector('[data-cart-lines]');
    const form = page.querySelector('form');
    const query = new URLSearchParams(location.search);
    const known = () => read().filter((l) => Object.hasOwn(items, l.link));
    if (query.has('failed')) {
      page.querySelector('[data-cart-failed]').hidden = false;
      track('Checkout Failed', { why: query.get('failed'), reason: query.get('reason') ?? 'unknown' });
    }
    // back from Stripe's checkout without paying; the mark comes off so a reload doesn't count it again
    if (query.has('returned')) {
      track('Checkout Abandoned', sizeOf(known(), items));
      query.delete('returned');
      history.replaceState(history.state, '', `${location.pathname}${query.size ? `?${query}` : ''}`);
    }
    form.addEventListener('submit', () => track('Checkout Click', sizeOf(known(), items)));
    const render = () => {
      // a thing that sold out or left the shop since it went in the cart drops out
      const cart = read().filter((l) => Object.hasOwn(items, l.link));
      write(cart);
      page.querySelector('[data-cart-full]').hidden = !cart.length;
      page.querySelector('[data-cart-empty]').hidden = !!cart.length;
      list.replaceChildren(...cart.map((line) => {
        const item = items[line.link];
        const row = fill(template, line, item);
        const change = (by) => {
          if (by === -line.qty) track('Remove from Cart', { product: item.title });
          const next = read().map((l) => (l.link === line.link ? { ...l, qty: l.qty + by } : l)).filter((l) => l.qty > 0);
          write(next);
          render();
        };
        const less = row.querySelector('[data-less]');
        const more = row.querySelector('[data-more]');
        less.disabled = line.qty <= 1;
        more.disabled = line.qty >= MAX_QTY;
        for (const [el, what] of [[less, 'one less'], [more, 'one more'], [row.querySelector('[data-remove]'), 'remove']]) {
          el.setAttribute('aria-label', `${what}: ${item.title}${item.format ? `, ${item.format}` : ''}`);
        }
        less.addEventListener('click', () => change(-1));
        more.addEventListener('click', () => change(1));
        row.querySelector('[data-remove]').addEventListener('click', () => change(-line.qty));
        return row;
      }));
      page.querySelector('[data-cart-total]').textContent = totalOf(cart, items);
      const ships = cart.some((l) => items[l.link].shipping.length);
      page.querySelector('[data-ships]').hidden = !ships;
      page.querySelector('[data-no-ship]').hidden = ships;
      form.elements.cart.value = JSON.stringify(cart.map(({ link, qty }) => ({ link, qty })));
    };
    render();
  };

  // Stripe sends the buyer here with ?paid=<checkout id>; the cart is then paid for, so it empties, and what was in
  // it stays for this tab (a reload still shows the order) to list it with her notes on what happens next
  const thanksPage = (page) => {
    const items = JSON.parse(page.dataset.items);
    if (new URLSearchParams(location.search).has('paid') && read().length) {
      const cart = read().filter((l) => Object.hasOwn(items, l.link));
      track('Purchase', { ...sizeOf(cart, items), products: cart.map((l) => items[l.link].title).join(', ').slice(0, 300), via: 'cart' });
      try { sessionStorage.setItem(PAID, JSON.stringify(read())); } catch (err) { console.warn('order not kept:', err); }
      write([]);
    }
    const paid = read(sessionStorage, PAID).filter((l) => Object.hasOwn(items, l.link));
    if (!paid.length) return;
    const template = page.querySelector('template');
    page.querySelector('[data-cart-lines]').replaceChildren(...paid.map((l) => fill(template, l, items[l.link])));
    const notes = [...new Set(paid.map((l) => items[l.link].thanks).filter(Boolean))];
    page.querySelector('[data-notes]').replaceChildren(...notes.flatMap((note) => note.split(/\n\s*\n/)).map((t) => Object.assign(document.createElement('p'), { textContent: t })));
    page.querySelector('[data-order]').hidden = false;
  };

  document.addEventListener('DOMContentLoaded', () => {
    flag(read());
    addButtons();
    const page = document.querySelector('[data-cart-page]');
    if (page) cartPage(page);
    const thanks = document.querySelector('[data-cart-thanks]');
    if (thanks) thanksPage(thanks);
  });
})();
