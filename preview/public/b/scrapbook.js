// Motion for the scrapbook (direction B). Everything here is decoration: with reduced motion
// or no JS, the page is the same page standing still.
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
  const frame = () => {
    queued = false;
    const mid = innerHeight / 2;
    // read every position first, then write, so the browser lays out once per frame
    const offs = drifters.map((el) => { const r = el.parentElement.getBoundingClientRect(); return (r.top + r.height / 2 - mid) * Number(el.dataset.drift); });
    drifters.forEach((el, i) => {
      const off = offs[i];
      el.style.translate = `0 ${off.toFixed(1)}px`;
      if (el.dataset.spin) el.style.rotate = `${(Number(el.dataset.r) + off * Number(el.dataset.spin) * 10).toFixed(2)}deg`;
    });
    for (const book of books) {
      const r = book.getBoundingClientRect();
      const p = Math.min(Math.max(-r.top / (r.height - innerHeight), 0), 1);
      const leaves = [...book.querySelectorAll('.leaf')];
      const turns = leaves.length - 1;
      leaves.forEach((leaf, i) => {
        const t = i < turns ? Math.min(Math.max(p * turns * 1.08 - i, 0), 1) : 0;
        // ease-in-out on each turn, so a page lifts, travels and lands
        const e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        leaf.style.transform = `rotateY(${(-180 * e).toFixed(2)}deg)`;
        leaf.style.zIndex = e > .5 ? 10 + i : 10 + leaves.length - i;
        // a masked cover keeps catching clicks through backface-visibility; a turned front has no links, so hide it
        leaf.querySelector('.front').style.visibility = e > .5 ? 'hidden' : '';
      });
    }
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  if (books.length) root.setAttribute('data-book-live', '');
  // Tab into a page that isn't face up: scroll the book to where that page lies open
  for (const book of books) book.addEventListener('focusin', (ev) => {
    if (!matchMedia('(min-width: 761px)').matches) return;
    const leaf = ev.target.closest('.leaf');
    const leaves = [...book.querySelectorAll('.leaf')];
    // the left page (no leaf) only shows before the first turn, so go back to the start
    const p = leaf ? (leaves.indexOf(leaf) + 1) / ((leaves.length - 1) * 1.08) : 0;
    scrollTo(0, book.getBoundingClientRect().top + scrollY + p * (book.offsetHeight - innerHeight));
  });
  frame();
}
