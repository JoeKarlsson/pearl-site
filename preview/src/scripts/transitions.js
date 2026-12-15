// Page changes (cross-document view transitions, transitions.css): which way the new page lands, and the picture
// that grows into its page (a shop photo into its product page, and back). A plain blocking script in <head>, since
// `pagereveal` fires at the new page's first paint, before deferred scripts run.
(() => {
  // "hold still" (the footer button, scrapbook.js) is kept in this browser and set here, before the first paint,
  // so a held page never starts to move; it also skips the page changes below
  let held = false;
  try { held = localStorage.getItem('pearl-still') === '1'; } catch (err) { console.warn('hold still not read:', err); }
  if (held) document.documentElement.dataset.still = '';
  // a page put back from the back-forward cache was set up before "hold still" changed elsewhere
  addEventListener('pageshow', (ev) => {
    if (!ev.persisted) return;
    try { if ((localStorage.getItem('pearl-still') === '1') !== held) location.reload(); } catch (err) { console.warn('hold still not read:', err); }
  });

  const PHOTO = 'work-photo';
  const KEY = 'pearl-page-from';
  const clean = (p) => p.replace(/(index)?(\.html)?$/, '').replace(/\/$/, '') || '/';
  const onScreen = (el) => {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && r.width > 0;
  };
  const source = (path) => [...document.querySelectorAll(`a[data-morph][href="${path}"] img.work`)].find(onScreen);
  const target = () => {
    const el = document.querySelector('[data-morph-target] img.work');
    return el && onScreen(el) ? el : null;
  };
  // the header holds still only where it sits at the top of the page on both sides; scrolled even partly away,
  // it would slide in from above, so it's simply there
  const headerAtRest = () => {
    const head = document.querySelector('.site-head');
    if (!head || head.getBoundingClientRect().top >= -1) return;
    for (const el of [head, head.querySelector('.mark')]) if (el) el.style.viewTransitionName = 'none';
  };
  // a transition the browser skips (a second click mid-change, a page that can't take part) rejects `ready` with an
  // AbortError or InvalidStateError: that's the skip, not a fault, so it stays out of analytics.js's error reports
  const skipQuietly = (t) => t.ready.catch((err) => { if (!['AbortError', 'InvalidStateError'].includes(err.name)) throw err; });
  const unname = () => document.querySelectorAll('[style*="view-transition-name"]').forEach((el) => { el.style.viewTransitionName = ''; });

  // Each history entry gets a number once, so going back can be told from going forward where the Navigation API
  // is missing (Safari before 26); an entry that already has its number was reached through history
  const traversed = history.state?.idx !== undefined;
  if (!traversed) history.replaceState({ ...history.state, idx: Date.now() }, '');

  // Back: an earlier history entry, up a level (a product back to the shop) or leftward along the nav
  const isBack = (from, to, fromIdx) => {
    const act = window.navigation?.activation;
    if (act?.navigationType === 'traverse' && act.from) return act.entry.index < act.from.index;
    if (traversed && fromIdx !== undefined) return history.state.idx < fromIdx;
    const depth = (p) => p.split('/').filter(Boolean).length;
    if (depth(to) !== depth(from)) return depth(to) < depth(from);
    const order = [...document.querySelectorAll('.topnav a')].map((a) => clean(new URL(a.href).pathname));
    const at = (p) => order.indexOf(`/${p.split('/')[1]}`);
    return at(to) >= 0 && at(from) >= 0 && at(to) < at(from);
  };

  // Safari's pageswap carries no destination, so remember the link that was followed (not one the page handled
  // itself, like a series tile opening the viewer)
  let clicked = null;
  addEventListener('click', (ev) => { clicked = ev.defaultPrevented ? null : ev.target.closest?.('a[href]')?.href ?? null; });

  // the old page, as it hands over: the direction (its own header and underline take part only with it), the
  // picture that will grow, and where it came from for the new page
  addEventListener('pageswap', (ev) => {
    sessionStorage.removeItem(KEY);
    if (!ev.viewTransition) return;
    skipQuietly(ev.viewTransition);
    if (held) return ev.viewTransition.skipTransition();
    const url = ev.activation?.entry.url ?? clicked;
    clicked = null;
    if (!url) return;
    const from = clean(location.pathname);
    const to = clean(new URL(url).pathname);
    ev.viewTransition.types.add(isBack(from, to) ? 'back' : 'forward');
    headerAtRest();
    const thumb = source(to);
    const el = thumb || target();
    if (el) el.style.viewTransitionName = PHOTO;
    sessionStorage.setItem(KEY, JSON.stringify({ from, to, idx: history.state?.idx, morph: el ? (thumb ? 'into' : 'out') : null }));
  });

  // the new page, at its first paint: which way it lands, and the picture taking over the name
  addEventListener('pagereveal', (ev) => {
    // a page put back from the back-forward cache still carries the names it gave on the way out (a pageshow
    // handler would run too late: on a restore it can follow pagereveal and wipe the names set here)
    unname();
    if (!ev.viewTransition) return;
    skipQuietly(ev.viewTransition);
    if (held) return ev.viewTransition.skipTransition();
    const to = clean(location.pathname);
    const old = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    sessionStorage.removeItem(KEY);
    const from = old?.to === to ? old.from : null;
    ev.viewTransition.types.add(from && isBack(from, to, old.idx) ? 'back' : 'forward');
    // every sheet lands its own way: the side still says forward or back, but how far, how high and how turned changes
    // each time (Joe, 2026-12-15: pages that "all clink in the same way" looked bad)
    const pick = (lo, hi) => lo + Math.random() * (hi - lo);
    const root = document.documentElement.style;
    root.setProperty('--sheet-x', `${pick(12, 30).toFixed(1)}px`);
    root.setProperty('--sheet-y', `${pick(-14, 18).toFixed(1)}px`);
    root.setProperty('--sheet-r', `${(pick(.3, 1.6) * (Math.random() < .5 ? -1 : 1)).toFixed(2)}deg`);
    root.setProperty('--sheet-o', `${pick(1, 4.5).toFixed(1)}px`);
    headerAtRest();
    ev.viewTransition.finished.then(unname);
    let el = null;
    if (from && old.morph === 'into') el = target();
    else if (from && old.morph === 'out') el = source(from);
    if (el) el.style.viewTransitionName = PHOTO;
  });
})();
