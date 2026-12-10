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
