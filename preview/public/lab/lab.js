// Motion for the /lab options. Everything here is decoration: with reduced motion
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
  }, { rootMargin: '0px 0px -12% 0px' });
  settlers.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) el.classList.add('in');
    else io.observe(el);
  });
  root.getBoundingClientRect();
  requestAnimationFrame(() => root.setAttribute('data-lab-ready', ''));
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
    for (const el of drifters) {
      const r = el.parentElement.getBoundingClientRect();
      const off = (r.top + r.height / 2 - mid) * Number(el.dataset.drift);
      el.style.translate = `0 ${off.toFixed(1)}px`;
    }
    for (const book of books) {
      const r = book.getBoundingClientRect();
      const p = Math.min(Math.max(-r.top / (r.height - innerHeight), 0), 1);
      const leaves = [...book.querySelectorAll('.leaf')];
      const turns = leaves.length - 1;
      let turned = 0;
      leaves.forEach((leaf, i) => {
        const t = i < turns ? Math.min(Math.max(p * turns * 1.08 - i, 0), 1) : 0;
        // ease-in-out on each turn, so a page lifts, travels and lands
        const e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        leaf.style.transform = `rotateY(${(-180 * e).toFixed(2)}deg)`;
        leaf.style.zIndex = e > .5 ? 10 + i : 10 + leaves.length - i;
        if (e > .5) turned = i + 1;
      });
      // only the back page lying face up on top can take focus; the rest are hidden or covered
      leaves.forEach((leaf, i) => { const back = leaf.querySelector('.back'); if (back) back.inert = i !== turned - 1; });
    }
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  if (books.length) root.setAttribute('data-book-live', '');
  frame();
}
