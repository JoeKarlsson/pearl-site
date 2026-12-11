// The scrapbook's script: motion, which is decoration only (with reduced motion or no JS the page
// is the same page standing still), and the detail view on series pages.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

// [data-settle]: stickers and tape press onto the page as they scroll in.
// Whatever is already on screen at load starts settled (nothing animates on first paint).
const settlers = [...document.querySelectorAll('[data-settle]')];
if (still || !('IntersectionObserver' in window)) {
  settlers.forEach((el) => el.classList.add('in'));
} else {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  });
  settlers.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) el.classList.add('in');
    else io.observe(el);
  });
  root.setAttribute('data-scrap-armed', '');
  root.getBoundingClientRect();
  requestAnimationFrame(() => root.setAttribute('data-scrap-ready', ''));
}

// [data-drift="0.2"]: drifts against the scroll at that rate, so layers separate.
// [data-book]: a tall section whose scroll progress (0-1) turns its leaves.
const drifters = [...document.querySelectorAll('[data-drift]')];
const books = [...document.querySelectorAll('[data-book]')];
if (!still && (drifters.length || books.length)) {
  let queued = false;
  // only pieces near the screen move; the rest wait where they are (a page has up to ~90)
  // all start near, so the first frame places every piece; the observer then drops the far ones
  const near = new Set(drifters);
  if ('IntersectionObserver' in window) {
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) e.isIntersecting ? near.add(e.target) : near.delete(e.target);
      ask();
    }, { rootMargin: '50% 0px' });
    drifters.forEach((el) => watch.observe(el));
  }
  const frame = () => {
    queued = false;
    const mid = innerHeight / 2;
    // read every position first, then write, so the browser lays out once per frame
    const moving = [...near];
    const offs = moving.map((el) => { const r = el.parentElement.getBoundingClientRect(); return (r.top + r.height / 2 - mid) * Number(el.dataset.drift); });
    const bookRects = books.map((book) => book.getBoundingClientRect());
    moving.forEach((el, i) => {
      const off = offs[i];
      el.style.translate = `0 ${off.toFixed(1)}px`;
      if (el.dataset.spin) el.style.rotate = `${(Number(el.dataset.r) + off * Number(el.dataset.spin) * 10).toFixed(2)}deg`;
    });
    books.forEach((book, bi) => {
      const r = bookRects[bi];
      const p = Math.min(Math.max(-r.top / (r.height - innerHeight), 0), 1);
      const leaves = [...book.querySelectorAll('.leaf')];
      const turns = leaves.length - 1;
      leaves.forEach((leaf, i) => {
        // each turn takes the middle 60% of its stretch of scroll, so the spread lies still between turns
        const t = i < turns ? Math.min(Math.max((p * turns * 1.08 - i - .2) / .6, 0), 1) : 0;
        // ease-in-out on each turn, so a page lifts, travels and lands
        const e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        leaf.style.transform = `rotateY(${(-180 * e).toFixed(2)}deg)`;
        leaf.style.zIndex = e > .5 ? 10 + i : 10 + leaves.length - i;
        // a masked cover keeps catching clicks through backface-visibility; a turned front has no links, so hide it
        leaf.querySelector('.front').style.visibility = e > .5 ? 'hidden' : '';
      });
    });
  };
  function ask() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  if (books.length) {
    root.setAttribute('data-book-live', '');
    // the margin collage steps aside beside the pinned notebook, so that screen holds still
    const pieces = [...document.querySelectorAll('.scatter .piece')];
    const clearBesideBooks = () => {
      const bands = books.map((b) => { const r = b.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; });
      const tops = pieces.map((el) => { const r = el.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; });
      pieces.forEach((el, i) => {
        const [top, bottom] = tops[i];
        el.style.visibility = bands.some(([a, b]) => bottom > a && top < b) ? 'hidden' : '';
      });
    };
    clearBesideBooks();
    addEventListener('resize', clearBesideBooks);
  }
  // Tab into a page that isn't face up: scroll the book to where that page lies open
  for (const book of books) book.addEventListener('focusin', (ev) => {
    if (!matchMedia('(min-width: 761px)').matches) return;
    const leaf = ev.target.closest('.leaf');
    const leaves = [...book.querySelectorAll('.leaf')];
    // the left page (no leaf) only shows before the first turn, so go back to the start. A leaf's
    // back lies open after its turn and its front before it; aim at the still spread in between turns.
    const k = leaves.indexOf(leaf);
    const p = leaf ? Math.min((ev.target.closest('.back') ? k + 1 : k) / ((leaves.length - 1) * 1.08), 1) : 0;
    scrollTo(0, book.getBoundingClientRect().top + scrollY + p * (book.offsetHeight - innerHeight));
  });
  frame();
}

// [data-gallery]: each tile links to its image; open it in the page's <dialog class="viewer"> instead,
// with previous and next (buttons, arrow keys). Esc and the close button shut it.
const gallery = document.querySelector('[data-gallery]');
const viewer = document.querySelector('dialog.viewer');
if (gallery && viewer) {
  const links = [...gallery.querySelectorAll('a')];
  const img = viewer.querySelector('img');
  const count = viewer.querySelector('.count');
  let at = 0;
  const show = (i) => {
    at = (i + links.length) % links.length;
    // the tile's WebP srcset, not the link's original JPEG (kept for no-JS and open-in-new-tab)
    const tile = links[at].querySelector('img');
    img.srcset = tile.srcset;
    img.src = links[at].href;
    img.alt = tile.alt;
    count.textContent = `${at + 1} of ${links.length}`;
    // fetch the neighbours now, so previous and next don't flash an empty frame
    for (const n of [at - 1, at + 1]) {
      const next = new Image();
      next.sizes = '100vw';
      next.srcset = links[(n + links.length) % links.length].querySelector('img').srcset;
    }
  };
  links.forEach((a, i) => a.addEventListener('click', (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return; // let new-tab clicks through
    ev.preventDefault();
    show(i);
    viewer.showModal();
  }));
  viewer.querySelector('.prev').addEventListener('click', () => show(at - 1));
  viewer.querySelector('.next').addEventListener('click', () => show(at + 1));
  viewer.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowLeft') show(at - 1);
    if (ev.key === 'ArrowRight') show(at + 1);
  });
  // a click on the dark backdrop (the dialog itself, not its picture or buttons) closes it
  viewer.addEventListener('click', (ev) => { if (ev.target === viewer) viewer.close(); });
  // back on the page, focus returns to the tile last shown
  viewer.addEventListener('close', () => links[at].focus());
}

// [data-closest] on the 404: offer the public page whose path is nearest the one asked for (edit
// distance over the sitemap). Shown only when a page is close enough to be a likely typo or old link.
const closest = document.querySelector('[data-closest]');
if (closest) {
  const distance = (a, b) => {
    let row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  };
  const asked = location.pathname.replace(/\.html$|\/$/g, '').toLowerCase();
  fetch('/sitemap.xml')
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`sitemap ${r.status}`))))
    .then((xml) => {
      const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).filter((p) => p !== '/');
      const best = paths.map((p) => [distance(asked, p), p]).sort((x, y) => x[0] - y[0])[0];
      // close enough to be a typo (/abuot -> /about): within a third of the path's length, at least 2 edits
      if (!best || best[0] > Math.max(2, best[1].length / 3)) return;
      const a = closest.querySelector('a');
      a.href = best[1];
      a.textContent = best[1];
      closest.hidden = false;
    })
    .catch((err) => console.error('closest page:', err));
}

// [data-typed]: the open page's line types itself once as it scrolls in. The untyped rest stays in
// place, unseen, so the line never reflows and screen readers always get all of it.
const typed = document.querySelector('[data-typed]');
if (typed && !still && 'IntersectionObserver' in window && typed.getBoundingClientRect().top > innerHeight) {
  const line = typed.textContent;
  const done = typed.appendChild(document.createElement('span'));
  const rest = typed.appendChild(document.createElement('span'));
  typed.firstChild.remove();
  rest.style.color = 'transparent';
  rest.textContent = line;
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    let i = 0;
    const step = () => {
      i++;
      done.textContent = line.slice(0, i);
      rest.textContent = line.slice(i);
      if (i < line.length) setTimeout(step, line[i - 1] === ' ' ? 90 : 45);
    };
    step();
  }, { threshold: 0.6 });
  io.observe(typed);
}

// [data-blackout]: her words become buttons; keep some, black out the rest. Blacked-out words leave
// the tab order and the accessibility tree, as they leave the poem.
const blackout = document.querySelector('[data-blackout]');
if (blackout) {
  const text = blackout.querySelector('.bo-text');
  const hint = blackout.querySelector('.hint');
  const words = text.textContent.trim().split(/\s+/).map((w) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = w;
    b.setAttribute('aria-pressed', 'false');
    return b;
  });
  text.replaceChildren(...words.flatMap((b) => [b, ' ']));
  text.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && !text.classList.contains('out')) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
  });
  blackout.querySelector('[data-go]').addEventListener('click', () => {
    const kept = words.filter((b) => b.getAttribute('aria-pressed') === 'true');
    if (!kept.length) { hint.textContent = 'pick a few words first'; return; }
    text.classList.add('out');
    for (const b of words) if (!kept.includes(b)) { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); }
    hint.textContent = `your poem: ${kept.map((b) => b.textContent).join(' ')}`;
  });
  blackout.querySelector('[data-reset]').addEventListener('click', () => {
    text.classList.remove('out');
    for (const b of words) { b.removeAttribute('tabindex'); b.removeAttribute('aria-hidden'); b.setAttribute('aria-pressed', 'false'); }
    hint.textContent = 'tap the words you want to keep';
  });
  blackout.querySelector('.bo-bar').hidden = false;
}

// [data-contents]: hovering or focusing a series line pins its cover (the line's own phone thumbnail,
// at a bigger size) in the figure beside the list.
const contents = document.querySelector('[data-contents]');
if (contents) {
  const peek = contents.querySelector('.peek');
  const img = peek.querySelector('img:not(.tape)');
  const show = (e) => {
    const a = e.target.closest('a');
    const thumb = a?.querySelector('.thumb');
    if (!thumb || img.getAttribute('src') === thumb.getAttribute('src')) return;
    for (const attr of ['src', 'srcset', 'width', 'height']) img.setAttribute(attr, thumb.getAttribute(attr));
    peek.querySelector('figcaption').textContent = a.querySelector('.t').textContent;
  };
  contents.addEventListener('mouseover', show);
  contents.addEventListener('focusin', show);
}

// [data-clock]: the footer's time in Saint Paul, where she works.
const clock = document.querySelector('[data-clock]');
if (clock) {
  const time = clock.querySelector('time');
  const tick = () => { time.textContent = new Date().toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }).toLowerCase(); };
  tick();
  setInterval(tick, 30000);
  clock.hidden = false;
}

// [data-probably]: the footer's "Pearl is probably ... right now" picks one of her lines on each visit.
const probably = document.querySelector('[data-probably]');
if (probably) {
  const lines = JSON.parse(probably.dataset.probably);
  probably.textContent = lines[Math.floor(Math.random() * lines.length)];
}
