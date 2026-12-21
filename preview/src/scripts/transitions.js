// Page changes (cross-document view transitions, transitions.css): which way the new page lands, and the picture
// that grows into its page (a shop photo into its product page, and back). A plain blocking script in <head>, since
// `pagereveal` fires at the new page's first paint, before deferred scripts run.
(() => {
  // "hold still" (the footer button, scrapbook.js) is kept in this browser and set here, before the first paint,
  // so a held page never starts to move; it also skips the page changes below
  let held = false;
  try { held = localStorage.getItem('pearl-still') === '1'; } catch (err) { console.warn('hold still not read:', err); }
  if (held) document.documentElement.dataset.still = '';
  // set before the first paint, so most pages paint without waiting for scrapbook.js (Layout.astro): the margin
  // pieces stay out until it has dropped the ones the page's end would cut and the rest wait to paste in
  // (Scatter.astro), and "copy" shows where the browser can copy
  document.documentElement.dataset.paste = '';
  if (navigator.clipboard) document.documentElement.dataset.clip = '';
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

  // ---- The new page is pasted up, not swung in whole (Joe, 2026-12-16: the whole page "on a string swaying into place"
  // was jarring; "I want the different sections to kind of like animate in in different angles"). The empty desk is
  // there at once, then each section on screen comes onto it its own way, at uneven gaps, top first, and its titles
  // and taped pictures after it. Every move picks its kind and amounts fresh, on twos like the rest of the site.
  const FPS = 12, POSE = 1000 / FPS;
  const pick = (lo, hi) => lo + Math.random() * (hi - lo);
  const either = () => (Math.random() < .5 ? -1 : 1);
  const back = (t, c) => 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
  // a move is a pose at t from 0 to 1: {x, y, r, s, sy, o (origin)}; held a pose at a time, with no in-betweens
  const poses = (n, at) => Array.from({ length: n + 1 }, (_, i) => {
    const { x = 0, y = 0, r = 0, s = 1, sy = s, o = 'center' } = at(i / n);
    return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)}, ${sy.toFixed(3)})`, transformOrigin: o, opacity: i ? 1 : 0, easing: 'steps(1, end)' };
  });
  const CORNERS = ['left top', 'right top', 'left bottom', 'right bottom'];
  // big is 1 for a whole section and larger for a title or picture, which can travel and turn further
  const moves = [
    // slid on from anywhere around it, a turn that comes out with a snap
    (big) => {
      const a = pick(0, 2 * Math.PI), d = pick(50, 110) * big, r = either() * pick(2, 6) * big, c = pick(1.2, 2);
      return poses(5, (t) => { const e = back(t, c); return { x: Math.cos(a) * d * (1 - e), y: Math.sin(a) * d * (1 - e), r: r * (1 - e) }; });
    },
    // dropped from above and pressed flat
    (big) => {
      const fall = pick(40, 90) * big, r = either() * pick(1.5, 5) * big, sq = pick(.03, .07);
      return poses(5, (t) => (t < .6 ? { y: -fall * (1 - (t / .6) ** 2), r: r * (1 - (t / .6) ** 2) } : { s: 1 + sq * .7 * Math.sin((t - .6) / .4 * Math.PI), sy: 1 - sq * Math.sin((t - .6) / .4 * Math.PI), o: 'center bottom' }));
    },
    // slapped down: a little big and turned, pressed flat
    (big) => {
      const g = pick(.06, .14) * big, r = either() * pick(3, 7) * big, c = pick(1.3, 2);
      return poses(4, (t) => { const e = back(t, c); return { s: 1 + g * (1 - e), r: r * (1 - e) }; });
    },
    // tipped up on a corner and laid down
    (big) => {
      const o = CORNERS[Math.floor(Math.random() * 4)], r = (o.startsWith('left') ? -1 : 1) * pick(6, 14) * big, c = pick(1.1, 1.7);
      return poses(5, (t) => { const e = back(t, c); return { r: r * (1 - e), y: 14 * big * (1 - e), o }; });
    },
  ];
  // what's on the page is main's blocks, through wrappers that draw nothing (`display: contents`)
  const blocks = (el) => [...el.children].flatMap((c) => (getComputedStyle(c).display === 'contents' ? blocks(c) : [c]));
  const pasteUp = (vt, morph) => {
    const main = document.querySelector('main');
    if (!main) return;
    const seen = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; };
    // a section holding the picture that grows into its page stays put around it
    const sections = blocks(main).filter((el) => seen(el) && !(morph && el.contains(morph)));
    const named = [];
    let wait = 0;
    sections.forEach((sec) => {
      named.push({ el: sec, big: 1, at: wait });
      let after = wait + pick(3, 5) * POSE;
      sec.querySelectorAll('h1, h2, .taped').forEach((bit) => {
        if (!seen(bit) || bit.closest('[aria-hidden="true"]')) return;
        named.push({ el: bit, big: 1.8, at: after });
        after += pick(1, 3) * POSE;
      });
      wait += pick(1, 3.5) * POSE;
    });
    named.forEach((n, i) => { n.name = `paste-${i}`; n.el.style.viewTransitionName = n.name; n.el.style.viewTransitionClass = 'paste'; });
    vt.ready.then(() => named.forEach((n) => {
      const kf = moves[Math.floor(Math.random() * moves.length)](n.big);
      document.documentElement.animate(kf, { duration: (kf.length - 1) * POSE, delay: n.at, fill: 'backwards', pseudoElement: `::view-transition-new(${n.name})` });
    }), () => {}); // a skipped change has nothing to paste; skipQuietly reports any real fault from the same `ready`
    vt.finished.then(() => named.forEach((n) => { n.el.style.viewTransitionClass = ''; }));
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
    let el = null;
    if (from && old.morph === 'into') el = target();
    else if (from && old.morph === 'out') el = source(from);
    if (el) el.style.viewTransitionName = PHOTO;
    pasteUp(ev.viewTransition, el);
    headerAtRest();
    ev.viewTransition.finished.then(unname);
  });
})();
