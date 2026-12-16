// Not bundled: Vite would inline a file this small as a data: URL, which the CSP blocks.
// Pearl's analytics (Plausible on Joe's server, DECISIONS.md 2026-12-16): what's popular, how people use the site, and
// what breaks. Queues events until Plausible's script (later in Layout.astro) loads. The first deferred script on the
// page, so track() is there for scrapbook.js and cart.js, and an error while they set the page up is caught.
// Plausible skips localhost and headless browsers (navigator.webdriver) and sets no cookies.
window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments); };
window.track = (name, props = {}) => window.plausible(name, { props: { ...props, path: location.pathname } });

// ---- what goes wrong: the first of each kind per page, so one broken page can't flood the dashboard
const once = new Set();
const reportOnce = (kind, props) => {
  if (once.has(kind)) return;
  once.add(kind);
  track(kind, props);
};
// Browser extensions throw into the page too; those aren't the site's errors. The site creates no
// Trusted Types policies, so any policy error is an extension's.
const extension = /^(chrome|moz|safari-web)-extension:/;
const isFromExtension = (message, source) => extension.test(source) || /trusted-types|TrustedTypePolicy/i.test(message);
const reportError = (message, source) => {
  message = String(message);
  if (!isFromExtension(message, source)) reportOnce('JS Error', { message: message.slice(0, 200), source });
};
// a picture, script or stylesheet that fails to load fires on its element, not the window, so it's caught on the way down
addEventListener('error', (e) => {
  const el = e.target;
  if (el === window) reportError(e.message, `${e.filename}:${e.lineno}`);
  else if (el instanceof HTMLImageElement) reportOnce('Asset Failed', { kind: 'image', src: el.currentSrc || el.src });
  else if (el instanceof HTMLScriptElement || el instanceof HTMLLinkElement) reportOnce('Asset Failed', { kind: el.localName, src: el.src || el.href });
}, true);
addEventListener('unhandledrejection', (e) => reportError(e.reason, 'promise'));
// the strict CSP blocking something the site itself asked for (a script, a picture, a frame)
document.addEventListener('securitypolicyviolation', (e) => {
  if (!extension.test(e.blockedURI) && !extension.test(e.sourceFile)) reportOnce('CSP Violation', { directive: e.effectiveDirective, blocked: e.blockedURI });
});

// ---- what people click. Product and series links say which one and from where; data-track="Event Name" on an
// element (ProductBody.astro) names its own event. Buttons the scripts drive (the cart, the gallery viewer, the
// stickers, the oracle) call track() themselves.
const slugAfter = (href, prefix) => (href.startsWith(prefix) ? href.slice(prefix.length).split(/[/?#]/)[0] : '');
const productHere = () => slugAfter(location.pathname, '/shop/');
document.addEventListener('click', (e) => {
  const el = e.target.closest('a, button');
  if (!el) return;
  if (el.dataset.track) return track(el.dataset.track, { product: productHere() });
  // a Stripe link straight to checkout; one with data-cart-add goes in the cart instead (cart.js)
  if (el.matches('a.buy') && !el.dataset.cartAdd) return track('Buy Click', { product: productHere(), format: el.dataset.buyFormat });
  if (el.matches('[data-copy]')) return track('Copy Email');
  const href = el.getAttribute('href') ?? '';
  if (href.startsWith('mailto:')) return track('Email Click');
  if (href === '/postcards') return track('Postcards Click');
  const product = slugAfter(href, '/shop/');
  if (product) return track('Product Click', { product });
  // a tile in a gallery opens in the viewer, which counts it as a Piece View
  const series = slugAfter(href, '/work/');
  if (series && !el.dataset.piece) return track('Series Click', { series });
});

document.addEventListener('DOMContentLoaded', () => {
  if (document.querySelector('[data-page="not-found"]')) track('404');
  // a product's thank-you page, where its Stripe Payment Link sends the buyer once paid; a reload counts once
  const bought = document.querySelector('[data-purchase]');
  if (bought) {
    const key = `purchase:${location.pathname}${location.search}`;
    try {
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        track('Purchase', { product: bought.dataset.purchase, format: bought.dataset.buyFormat, via: 'buy now' });
      }
    } catch (err) {
      console.warn('purchase not counted:', err);
    }
  }
});
