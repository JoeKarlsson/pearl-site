// The scrapbook's script: motion, which is decoration only (with reduced motion or no JS the page
// is the same page standing still), and the detail view on series pages.
// Everything below measures the page, so it waits for the first frame: by then the stylesheets apply in every
// engine (WebKit runs this deferred script before them, and measured an unstyled page), and it's still before first paint.
requestAnimationFrame(() => {
// the operating system's reduced motion, or the footer's "hold still" (set by transitions.js before first paint)
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || 'still' in document.documentElement.dataset;
const root = document.documentElement;

// One way of moving for the whole site, never the same move twice (Joe, 2026-12-15: "I need it to feel more random and
// different ... generally across the site"): poses at 12 a second (on twos), a little jitter on the in-between poses, an
// easeOutBack snap whose strength varies, and one light from above. Every animation picks its own amounts from ranges.
const FPS = 12;
const POSE = 1000 / FPS;
const jitter = (amount) => (Math.random() * 2 - 1) * amount;
const pick = (lo, hi) => lo + Math.random() * (hi - lo);
const either = () => (Math.random() < .5 ? -1 : 1);
const back = (t, c = 1.45) => 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
// a fade is its own track: on a move added onto a piece's own place (composite 'add') opacity adds to 1 and stays 1.
// A fade in holds its start through any delay and lets go at the end; a fade out holds its end (the piece goes)
const fade = (el, from, to, ms, delay = 0) => el.animate([{ opacity: from }, { opacity: to }], { duration: ms, delay, easing: `steps(${Math.max(1, Math.round(ms / POSE))}, start)`, fill: to > from ? 'backwards' : 'both' });

// A margin piece the collage layer would clip at the page's end stays out: whole or not at all ("some elements are still
// being cut off", Joe, 2026-12-12). A piece is a square centred on its top, turned up to 30deg: its corner reaches .7 of its width below (its own inline width: a hidden one measures 0),
// and a drifting one (below) slides down by up to its rate times half the screen while it's on screen.
// The collage ends at the footer's top, not the layer's: no piece lies behind her name and links.
const field = document.querySelector('.scatter:not(.pinned)');
const colophon = document.querySelector('.colophon');
const dropClippedPieces = () => {
  const end = Math.min(field.clientHeight, colophon ? colophon.getBoundingClientRect().top - field.getBoundingClientRect().top : Infinity);
  for (const el of field.querySelectorAll('.piece')) {
    const drift = Math.max(0, Number(el.querySelector('[data-drift]')?.dataset.drift ?? 0)) * innerHeight / 2;
    el.classList.toggle('past-end', parseFloat(el.style.top) + parseFloat(el.style.width) * .7 + drift > end);
  }
};
// checked again whenever the page's height changes (a mood board laying itself out, a font arriving), not only on resize
if (field) { dropClippedPieces(); new ResizeObserver(dropClippedPieces).observe(document.body); }

// [data-settle]: stickers and tape press onto the page as they scroll in, on twos, each its own way: lifted a little
// bigger, turned either way, then pressed down with a snap of its own.
// Whatever is already on screen at load starts settled (nothing animates on first paint).
const settlers = [...document.querySelectorAll('[data-settle]')];
const pressOn = (el) => {
  const n = Math.round(pick(3, 5)), grow = pick(.08, .22), turn = either() * pick(5, 14), up = pick(4, 14), c = pick(1.1, 1.9);
  el.animate(Array.from({ length: n + 1 }, (_, i) => {
    const e = back(i / n, c), j = i > 0 && i < n;
    return { transform: `translate(${j ? jitter(1).toFixed(1) : 0}px, ${(-up * (1 - e)).toFixed(1)}px) rotate(${(turn * (1 - e)).toFixed(2)}deg) scale(${(1 + grow * (1 - e)).toFixed(3)})`, easing: 'steps(1, end)' };
  }), { duration: (n + 1) * POSE, composite: 'add' });
};
if (still || !('IntersectionObserver' in window)) {
  settlers.forEach((el) => el.classList.add('in'));
} else {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); pressOn(e.target); io.unobserve(e.target); }
  });
  // every rect read before any class is written, so the loop lays the page out once, not once per sticker
  const inView = settlers.map((el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
  settlers.forEach((el, i) => (inView[i] ? el.classList.add('in') : io.observe(el)));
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
      const landed = leaves.map(() => 0);
      leaves.forEach((leaf, i) => {
        // each turn takes the middle 60% of its stretch of scroll, so the spread lies still between turns
        const t = i < turns ? Math.min(Math.max((p * turns * 1.08 - i - .2) / .6, 0), 1) : 0;
        // ease-in-out on each turn, so a page lifts, travels and lands
        const e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        landed[i] = e;
        leaf.style.transform = `rotateY(${(-180 * e).toFixed(2)}deg)`;
        leaf.style.zIndex = e > .5 ? 10 + i : 10 + leaves.length - i;
        // a masked cover keeps catching clicks through backface-visibility; a turned front has no links, so hide it
        leaf.querySelector('.front').style.visibility = e > .5 ? 'hidden' : '';
      });
      // between turns the spread lies still: say which one, once (the sticker sheet hops to it)
      const settled = landed.every((e) => e === 0 || e === 1);
      const spread = String(landed.filter((e) => e === 1).length);
      if (settled && spread !== book.dataset.spread) { book.dataset.spread = spread; book.dispatchEvent(new Event('spread')); }
    });
  };
  function ask() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  if (books.length) {
    // pinned centred on the screen ("I want this part of the homepage to be centered on the page", Joe, 2026-12-14),
    // from the notebook's real height, but never so low that the sticker sheet hanging off its lower corner (44px at
    // most, scaled with it) leaves the screen
    const centreStages = () => books.forEach((book) => {
      const h = book.querySelector('.nb').getBoundingClientRect().height;
      const hang = 52 * Number(getComputedStyle(root).getPropertyValue('--big') || 1);
      book.querySelector('.stage').style.top = `${Math.max(16, Math.min((innerHeight - h) / 2, innerHeight - h - hang))}px`;
    });
    // a notebook taller than the screen can't be read pinned: its lower lines and links stay below the screen's edge
    // (WCAG 1.4.10). A little too tall (a 1512x800 laptop), it shrinks to fit, to 85% at most; any taller (a phone on
    // its side, a laptop zoomed in) it lies flat and scrolls like any page
    const spread = matchMedia('(min-width: 761px)');
    const room = () => innerHeight - 16 - 52 * Number(getComputedStyle(root).getPropertyValue('--big') || 1);
    const tallest = () => Math.max(...books.map((book) => book.querySelector('.nb').getBoundingClientRect().height));
    // the sticker sheet takes its seat (scrapbook's seat, below) to match: on a pinned notebook's corner if one is
    // free of her words, under the about text if not, which makes the notebook taller; so it sits before the measure
    const seatSheets = () => books.forEach((book) => book.dispatchEvent(new Event('laid')));
    const pinOrLay = () => {
      root.setAttribute('data-book-live', '');
      root.style.removeProperty('--fit');
      seatSheets();
      if (!spread.matches) return;
      const fit = placement.notebookFit(room(), tallest());
      if (fit === null) { root.removeAttribute('data-book-live'); seatSheets(); return; }
      if (fit) root.style.setProperty('--fit', fit);
      centreStages();
    };
    // pinned straight away, and measured once the rest of this script has run, so the sheet's seat is listening
    root.setAttribute('data-book-live', '');
    queueMicrotask(pinOrLay);
    addEventListener('resize', pinOrLay);
    // again as her fonts arrive: the fallback font wraps longer, so a measure before them reads too tall (fonts.ready
    // alone can resolve before they've begun to load)
    document.fonts.addEventListener('loadingdone', pinOrLay);
    // and as its pictures arrive and change its height (each measure starts from its natural size, so the shrink
    // settles at once); a flat notebook waits for a resize, so it can't flip back and forth with its own size
    if ('ResizeObserver' in window) {
      const sized = new ResizeObserver(() => { if (root.hasAttribute('data-book-live')) pinOrLay(); });
      books.forEach((book) => sized.observe(book.querySelector('.nb')));
    }
    // the margin collage steps aside beside the pinned notebook, so that screen holds still (it has its own, pinned with it)
    const pieces = [...document.querySelectorAll('.scatter:not(.pinned) .piece')];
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
    // only a page's own links and buttons: the sticker sheet lies over the pages, on none of them
    if (!leaf && !ev.target.closest('.half.left')) return;
    const leaves = [...book.querySelectorAll('.leaf')];
    // the left page (no leaf) only shows before the first turn, so go back to the start. A leaf's
    // back lies open after its turn and its front before it; aim at the still spread in between turns.
    const k = leaves.indexOf(leaf);
    const p = leaf ? placement.spreadProgress(ev.target.closest('.back') ? k + 1 : k, leaves.length - 1) : 0;
    scrollTo(0, book.getBoundingClientRect().top + scrollY + p * (book.offsetHeight - innerHeight));
  });
  // A sideways swipe across the pinned notebook turns its pages, a finger on a tablet or two on a trackpad (Joe,
  // 2026-12-19). The page follows the fingers (the scroll moves with them, so the turn is the scroll's own and the
  // two never disagree), a page's width of travel for a whole turn; let go, it finishes the turn or falls back.
  // One jump per swipe was "kinda finicky": a trackpad's momentum ran a second swipe into the first.
  for (const book of books) {
    const nb = book.querySelector('.nb');
    const turns = book.querySelectorAll('.leaf').length - 1;
    // only while it's pinned on screen: one peeking in under the desk, or scrolling away, would leap the page to it.
    // It pins where its stage sticks (centreStages sets that top), before its turns begin at the book's top.
    const pinned = () => {
      if (!root.hasAttribute('data-book-live') || !matchMedia('(min-width: 761px)').matches) return false;
      const r = book.getBoundingClientRect();
      return r.top <= (parseFloat(book.querySelector('.stage').style.top) || 0) + 1 && r.bottom >= innerHeight - 1;
    };
    const scrollAt = (x) => book.getBoundingClientRect().top + scrollY + placement.spreadProgress(x, turns) * (book.offsetHeight - innerHeight);
    const nearest = () => {
      const r = book.getBoundingClientRect();
      return Math.min(Math.round(Math.min(Math.max(-r.top / (r.height - innerHeight), 0), 1) * turns * 1.08), turns);
    };
    // where it stops being pinned, at its end (way 1) or its start (way -1), so a swipe past it moves it at once
    const edge = (way) => {
      const r = book.getBoundingClientRect();
      return way > 0 ? r.bottom + scrollY - innerHeight : r.top + scrollY - (parseFloat(book.querySelector('.stage').style.top) || 0);
    };
    // { k: the spread it started from, travel: px toward the next page, past: carried on past its first or last page }
    let drag = null;
    const follow = (travel) => {
      const way = Math.sign(travel);
      drag.travel = travel;
      // no page that way: the swipe carries on past the notebook, to the page above or below it, so its end is
      // plain (Joe, 2026-12-19: on the last page it "hangs ... and isnt clear it's done")
      drag.past = way !== 0 && (drag.k + way < 0 || drag.k + way > turns);
      const top = drag.past ? edge(way) + travel : scrollAt(placement.dragTurn(drag.k, turns, travel, nb.getBoundingClientRect().width / 2));
      scrollTo({ top, behavior: 'instant' });
    };
    const letGo = () => {
      if (!drag) return;
      if (!drag.past) scrollTo({ top: scrollAt(placement.dragEnd(drag.k, turns, drag.travel)), behavior: 'smooth' });
      drag = null;
      endRun();
    };
    // a finger: sideways is the notebook's (touch-action: pan-y, book.css); up and down the browser takes as a scroll
    // the sticker sheet's jewels are dragged off it, so a drag that starts there is theirs
    let touch = null;
    nb.addEventListener('pointerdown', (ev) => {
      if (!ev.isPrimary) { touch = null; letGo(); return; } // a second finger: a pinch, not a swipe
      touch = ev.pointerType === 'touch' && pinned() && !ev.target.closest('.sticker-sheet') ? { x: ev.clientX, y: ev.clientY } : null;
    });
    nb.addEventListener('pointermove', (ev) => {
      if (!touch || !ev.isPrimary) return;
      const travel = touch.x - ev.clientX;
      if (!drag && Math.abs(travel) > 10 && Math.abs(travel) > 1.5 * Math.abs(touch.y - ev.clientY)) drag = { k: nearest(), travel: 0 };
      if (drag) follow(travel);
    });
    const lift = () => { touch = null; letGo(); };
    nb.addEventListener('pointerup', lift);
    nb.addEventListener('pointercancel', lift); // the browser took it as a scroll
    // a trackpad: a swipe comes as a run of wheel events, its momentum trailing off after the fingers lift; the run
    // ends after 150ms without one, or at the first up-and-down one, which scrolls as always: a Mac's wheel rarely
    // stops for 150ms, and a run that held on to it swallowed the scroll after a swipe. A swipe in the tail shows as
    // a jump in speed and turns the next page. While the run lasts, its sideways wheel is the notebook's, wherever
    // the pointer goes: kept from the browser, which would take it as Back or Forward.
    let quiet, last = 0;
    function endRun() { clearTimeout(quiet); last = 0; removeEventListener('wheel', onRun); }
    function onRun(ev) {
      if (Math.abs(ev.deltaY) >= 4 && Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) { letGo(); return; }
      ev.preventDefault();
      if (!drag.past && placement.freshSwipe(last, ev.deltaX)) drag = { k: placement.dragEnd(drag.k, turns, drag.travel), travel: 0 };
      last = ev.deltaX;
      follow(drag.travel + ev.deltaX);
      clearTimeout(quiet);
      quiet = setTimeout(letGo, 150);
    }
    // the run starts on the notebook; its listener on the window then takes this first event too, as it bubbles up
    nb.addEventListener('wheel', (ev) => {
      if (drag || !pinned() || Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return;
      drag = { k: nearest(), travel: 0 };
      addEventListener('wheel', onRun, { passive: false });
    });
  }
  frame();
}

// [data-board]: the everything page as one mood board (EverythingBody.astro). placement.moodBoard lays her pieces out in
// straight columns to the sheet's width, with her things in spots of their own and jewels over the pictures' corners,
// cloned from the page's <template data-cutouts>. Pointing at a piece (or tabbing to it) lifts it out, bigger, with its
// series on a label (Pearl: the pop-out was distracting, so it's small, nothing moves on scroll, and only the picture moves).
// MoodBoard.astro: everything's board, and the work page's small one.
document.querySelectorAll('[data-board]').forEach((board) => {
  const kit = JSON.parse(board.dataset.kit);
  const wrap = board.parentElement;
  const cutouts = new Map([...wrap.querySelector('template[data-cutouts]').content.children].map((img) => [img.dataset.name, img]));
  const cutout = (name, cls, style) => Object.assign(cutouts.get(name).cloneNode(), { className: cls, style });
  const items = [...board.children];
  const label = wrap.querySelector('.lift-label');
  let laidAt = 0;
  let shown = items;
  const layout = () => {
    setDown(); // a lifted piece's offsets are from the old layout
    board.querySelectorAll('.thing, .jewel').forEach((el) => el.remove());
    // the pieces this screen shows (a phone leaves some out); the card at the end has its own shape, no picture
    shown = items.filter((li) => getComputedStyle(li).display !== 'none');
    const pieces = shown.map((li) => { const img = li.querySelector('img'); return { ratio: li.dataset.ratio ? Number(li.dataset.ratio) : img.height / img.width, words: li.classList.contains('words'), last: li.classList.contains('more') }; });
    const lay = (width) => placement.moodBoard({ pieces, things: kit.things, kinds: kit.kinds, width, openRows: Number(board.dataset.openRows ?? 2) });
    // a small board is laid out at its full, unshrunk size. One in a [data-board-fill] box (the contents' collage) is
    // shrunk just enough to fill the box's height, so it runs the length of the list beside it (Joe, 2026-12-15:
    // "take up the whole height, not just the corner")
    let shrink = parseFloat(getComputedStyle(wrap).getPropertyValue('--shrink')) || 1;
    laidAt = wrap.clientWidth / shrink;
    const fill = wrap.closest('[data-board-fill]');
    if (fill) {
      wrap.style.width = '';
      const box = wrap.clientWidth;
      ({ layoutWidth: laidAt, shrink } = placement.fitBoard({ heightAt: (w) => lay(w).height, width: box, room: fill.clientHeight - Number(fill.dataset.boardFill || 0) }));
      wrap.style.setProperty('--shrink', shrink);
      wrap.style.width = `${laidAt * shrink}px`;
    }
    const laid = lay(laidAt);
    laid.pieces.forEach((p, i) => {
      // across in shares of the board's width, so until a resize lays it out again it stretches with the window
      // instead of running past the page
      Object.assign(shown[i].style, { left: `${(p.x / laidAt) * 100}%`, top: `${p.y}px`, width: `${(p.w / laidAt) * 100}%`, height: `${p.h}px` });
    });
    for (const t of laid.things) {
      const li = document.createElement('li');
      li.className = 'thing';
      li.ariaHidden = 'true';
      li.style.cssText = `left:${(t.x / laidAt) * 100}%;top:${t.y}px;width:${(t.w / laidAt) * 100}%;z-index:20`;
      li.append(cutout(t.name, '', ''));
      board.append(li);
    }
    for (const j of laid.jewels) {
      const img = cutout(j.name, 'jewel', `left:${j.x}px;top:${j.y}px;width:${j.w}px;rotate:${j.turn}deg;z-index:2`);
      img.ariaHidden = 'true';
      shown[j.piece].append(img);
    }
    board.style.height = `${laid.height}px`;
    board.classList.add('laid');
    // a small board is drawn shrunk: its wrapper takes the height it shows at
    if (shrink !== 1) wrap.style.height = `${laid.height * shrink}px`;
  };

  // Pointed at: the picture lifts off like every card on the site (the lift-off, below), over its neighbours, with its
  // series on a label under it.
  let lifted = null;
  const liftOut = (li) => {
    if (lifted === li) return;
    setDown();
    const a = li.querySelector('a');
    const r = li.getBoundingClientRect();
    li.classList.add('lifted');
    lifted = li;
    const [series, of] = a.dataset.name.split(/, (?=\d+ of \d+$)/);
    label.replaceChildren(series, Object.assign(document.createElement('small'), { textContent: of }));
    // placed in the board's wrapper, from where the piece is drawn (a small board is scaled)
    const w = wrap.getBoundingClientRect();
    label.style.left = `${r.left - w.left + 8}px`;
    label.style.top = `${r.bottom - w.top - 8}px`;
    label.classList.add('on');
  };
  const setDown = () => {
    if (!lifted) return;
    lifted.classList.remove('lifted');
    lifted = null;
    label.classList.remove('on');
  };
  // the card at the end lifts (the site's lift-off) but has no series label
  const pieceOf = (e) => e.target.closest?.('li:not(.thing, .more)');
  let leaving;
  board.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch' || !pieceOf(e)) return;
    clearTimeout(leaving);
    liftOut(pieceOf(e));
  });
  board.addEventListener('pointerout', (e) => {
    if (e.pointerType === 'touch' || board.contains(e.relatedTarget?.closest?.('[data-board] > li:not(.thing)') ?? null)) return;
    leaving = setTimeout(setDown, 60);
  });
  // only keyboard focus lifts: a tap or click focuses the link too, and opens it
  board.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible') && !viewer?.open && pieceOf(e)) liftOut(pieceOf(e)); });
  board.addEventListener('focusout', setDown);
  document.querySelector('dialog.viewer')?.addEventListener('close', setDown);
  // scrolling sets a pointed-at piece down, but not the one the keyboard is on (Tab scrolls the page to it)
  addEventListener('scroll', () => {
    if (!lifted) return;
    const kept = lifted.contains(document.activeElement) && document.activeElement.matches(':focus-visible') ? lifted : null;
    setDown();
    if (kept) liftOut(kept);
  }, { passive: true });

  // laid out now if it has a width, then again whenever its width changes; a board kept hidden (the contents'
  // collages, one shown at a time) is laid out as it's first shown. Layout sets the wrap's own height, so the observer
  // never lays out inside its own callback: that is a resize loop, which Safari reports as an uncaught error.
  const width = () => (wrap.closest('[data-board-fill]') ? `${wrap.parentElement.clientWidth}x${wrap.closest('[data-board-fill]').clientHeight}` : wrap.clientWidth / (parseFloat(getComputedStyle(wrap).getPropertyValue('--shrink')) || 1));
  let seen;
  const layoutIfResized = () => { const now = width(); if (wrap.clientWidth && now !== seen) { seen = now; layout(); } };
  layoutIfResized();
  let resizing = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(resizing);
    resizing = requestAnimationFrame(layoutIfResized);
  }).observe(wrap);
});

// [data-gallery]: each tile links to its image; open it in the page's <dialog class="viewer"> instead (Viewer.astro):
// the plate and its facing page, the series as a contact sheet under them, previous and next (buttons, arrow keys,
// the sheet's frames). Esc, the close button and a click on the red table round the spread shut it.
const gallery = document.querySelector('[data-gallery]');
const viewer = document.querySelector('dialog.viewer');
if (gallery && viewer) {
  const links = [...gallery.querySelectorAll('a[data-piece]')];
  const img = viewer.querySelector('.plate img');
  const plate = viewer.querySelector('.plate');
  const spread = viewer.querySelector('.opening');
  const info = viewer.querySelector('.info');
  const loop = viewer.querySelector('.loop');
  const frames = viewer.querySelector('.frames');
  const steps = [...viewer.querySelectorAll('.step')];
  let at = 0, counted = -1;
  const ratioOf = (a) => { const t = a.querySelector('img'); return t.naturalWidth ? t.naturalWidth / t.naturalHeight : t.getAttribute('width') / t.getAttribute('height'); };
  const showInfo = (d) => {
    info.querySelector('.group').textContent = d.group ?? '';
    // on the series page its name is plain; on everything it links to the series
    const series = info.querySelector('.series');
    series.textContent = d.seriesTitle ?? '';
    if (d.series) series.href = d.series;
    else series.removeAttribute('href');
    for (const [part, text] of [['about', d.about], ['poem', d.words]]) {
      const p = info.querySelector(`.${part}`);
      p.textContent = text ?? '';
      p.hidden = !text;
    }
    const shop = info.querySelector('[data-act="shop"]');
    shop.href = d.shop;
    shop.textContent = d.shopLabel;
    info.querySelector('[data-act="copy"]').textContent = 'copy a link to it';
    // a poem sets the page's height, so it reads in full (Viewer.astro)
    viewer.classList.toggle('long', !!d.words);
  };
  // The contact sheet: every piece on the page as a small frame, built when the viewer first opens. The arrows at its
  // ends show only when it runs over, and grey out (aria-disabled, so a focused arrow keeps focus) at either end.
  const sheetUpdate = () => {
    const over = frames.scrollWidth > frames.clientWidth + 1;
    steps.forEach((b) => { b.hidden = !over; });
    steps[0].setAttribute('aria-disabled', frames.scrollLeft < 2);
    steps[1].setAttribute('aria-disabled', frames.scrollLeft > frames.scrollWidth - frames.clientWidth - 2);
  };
  const buildSheet = () => {
    if (frames.childElementCount) return;
    frames.append(...links.map((a, i) => {
      const t = a.querySelector('img');
      const f = Object.assign(document.createElement('a'), { href: a.href });
      f.setAttribute('aria-label', a.dataset.alt ?? t.alt);
      const thumb = Object.assign(document.createElement('img'), { alt: '', loading: 'lazy', decoding: 'async', sizes: '120px', srcset: t.srcset, src: t.currentSrc || t.src });
      thumb.width = Number(t.getAttribute('width')) || 56;
      thumb.height = Number(t.getAttribute('height')) || 56;
      f.append(thumb);
      f.addEventListener('click', (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return; // let new-tab clicks through
        ev.preventDefault();
        show(i);
      });
      return f;
    }));
    new ResizeObserver(sheetUpdate).observe(frames);
  };
  frames.addEventListener('scroll', sheetUpdate, { passive: true });
  steps.forEach((b) => b.addEventListener('click', () => {
    if (b.getAttribute('aria-disabled') !== 'true') frames.scrollBy({ left: Number(b.dataset.step) * frames.clientWidth * 0.8 });
  }));
  const showFrame = () => {
    buildSheet();
    const f = frames.children[at];
    for (const a of frames.children) if (a !== f) a.removeAttribute('aria-current');
    f.setAttribute('aria-current', 'true');
    f.append(loop);
    // centred, at once: the sheet doesn't sweep across on each turn of the page
    frames.scrollTo({ left: f.offsetLeft - frames.clientWidth / 2 + f.offsetWidth / 2, behavior: 'instant' });
    sheetUpdate();
  };
  const show = (i) => {
    at = (i + links.length) % links.length;
    // the tile's WebP srcset, not the link's original JPEG (kept for no-JS and open-in-new-tab)
    const tile = links[at].querySelector('img');
    img.srcset = tile.srcset;
    img.src = links[at].href;
    // a poem's tile points to its words below it; the open picture, alone in the viewer, carries them itself
    img.alt = links[at].dataset.alt ?? tile.alt;
    const ratio = ratioOf(links[at]);
    plate.style.setProperty('--r', ratio > 0 ? ratio.toFixed(3) : 1);
    spread.classList.toggle('wide', ratio > 1);
    showInfo(links[at].dataset);
    if (viewer.open) showFrame();
    if (history.state?.viewer) history.replaceState({ viewer: true }, '', `#${at + 1}`);
    // show() runs again as the opening transition ends, so a piece is counted when it changes, not each time it's drawn
    if (at !== counted) track('Piece View', { piece: links[at].dataset.piece });
    counted = at;
    // fetch the neighbours now, so previous and next don't flash an empty frame
    for (const n of [at - 1, at + 1]) {
      const next = new Image();
      next.sizes = img.sizes;
      next.srcset = links[(n + links.length) % links.length].querySelector('img').srcset;
    }
  };
  const open = () => { viewer.showModal(); viewer.scrollTop = 0; showFrame(); };
  // the tile grows into the viewer and shrinks back into the tile last shown (transitions.css), when it's on screen.
  // It opens on the copy the tile already loaded, so it never waits on a download, then takes the full picture.
  let running = null;
  const morph = (to, change) => {
    const tile = links[at].querySelector('img');
    const r = tile.getBoundingClientRect();
    // a tile still loading has no copy to grow from, so the viewer just opens
    if (still || !document.startViewTransition || r.bottom < 0 || r.top > innerHeight || !tile.complete || !tile.naturalWidth) { change(); return; }
    (to === 'viewer' ? tile : img).style.viewTransitionName = 'work-photo';
    const t = document.startViewTransition({
      types: to === 'viewer' ? [] : ['shrink'],
      update: async () => {
        tile.style.viewTransitionName = '';
        img.style.viewTransitionName = '';
        change();
        if (to === 'viewer') {
          img.removeAttribute('srcset');
          img.src = tile.currentSrc;
          img.style.viewTransitionName = 'work-photo';
          await img.decode();
        } else {
          links[at].querySelector('img').style.viewTransitionName = 'work-photo';
        }
      },
    });
    running = t;
    // Esc mid-open skips the opening transition: a skip, not a fault, so it stays out of the error reports
    t.ready.catch((err) => { if (err.name !== 'AbortError') throw err; });
    t.finished.finally(() => {
      if (running !== t) return; // a close that started mid-open owns the names now
      tile.style.viewTransitionName = '';
      img.style.viewTransitionName = '';
      if (to === 'viewer' && viewer.open) {
        show(at);
        // clicks during the transition land on the page root and can leave focus on <body>
        if (document.activeElement === document.body) viewer.querySelector('.close').focus();
      }
    });
  };
  // Opening a piece adds a step to the browser's history, so Back closes it and leaves you where you were (Joe,
  // 2026-12-15: "I hit back, it wanted to take me to the back to the previous page I was on"); previous and next
  // rewrite that step's #n, so Back never walks through the pieces.
  const closeNow = () => { counted = -1; morph('tile', () => viewer.close()); };
  const close = () => (history.state?.viewer ? history.back() : closeNow());
  addEventListener('popstate', () => { if (viewer.open && !history.state?.viewer) closeNow(); });
  links.forEach((a, i) => a.addEventListener('click', (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return; // let new-tab clicks through
    ev.preventDefault();
    at = i;
    history.pushState({ viewer: true }, '', `#${i + 1}`);
    morph('viewer', () => { show(i); open(); });
  }));
  viewer.querySelector('.close').addEventListener('click', (ev) => { ev.preventDefault(); close(); });
  viewer.addEventListener('cancel', (ev) => { ev.preventDefault(); close(); });
  viewer.querySelector('.prev').addEventListener('click', () => show(at - 1));
  viewer.querySelector('.next').addEventListener('click', () => show(at + 1));
  const menu = document.querySelector('[data-piece-menu]');
  viewer.addEventListener('keydown', (ev) => {
    if (menu.matches(':popover-open')) return; // the menu acts on the piece it opened for
    if (ev.key === 'ArrowLeft') show(at - 1);
    if (ev.key === 'ArrowRight') show(at + 1);
  });
  // a click on the red table round the spread closes it, and so does one on the empty band of the plate's box
  // (the <img> fills a box with the picture fitted inside it)
  viewer.addEventListener('click', (ev) => {
    const onPicture = ev.target === img && placement.insideContained(img.getBoundingClientRect(), img.naturalWidth, img.naturalHeight, ev.clientX, ev.clientY);
    if (ev.target === viewer || ev.target.matches('.table') || (ev.target === img && !onPicture)) close();
  });
  // back on the page, focus returns to the tile last shown
  viewer.addEventListener('close', () => links[at].focus());

  // What can be done with a piece, from the facing page or her piece menu (PieceMenu.astro): right-click a piece, on
  // the page or in the viewer. Shift + right-click keeps the browser's own menu.
  const act = async (name, a, el) => {
    const piece = new URL(a.dataset.piece, location.href).href;
    track('Piece Action', { action: name, piece: a.dataset.piece });
    if (name === 'copy') {
      try {
        await navigator.clipboard.writeText(piece);
        el.textContent = 'link copied';
      } catch (err) {
        console.warn('link not copied:', err);
        el.textContent = `not copied: ${piece}`;
      }
    }
  };
  info.querySelector('.acts').addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (el) act(el.dataset.act, links[at], el);
  });
  const item = (name) => menu.querySelector(`[data-act="${name}"]`);
  let menuFor = null;
  let menuFrom = null;
  const openMenu = (a, x, y, from) => {
    menuFor = a;
    menuFrom = from;
    item('series').hidden = !a.dataset.series;
    if (a.dataset.series) item('series').href = a.dataset.series;
    item('shop').href = a.dataset.shop;
    item('shop').textContent = a.dataset.shopLabel;
    item('copy').textContent = 'copy a link to it';
    menu.querySelector('.hint').hidden = !matchMedia('(hover: hover)').matches;
    // inside the open viewer, since a modal dialog leaves everything outside it inert
    const host = viewer.open ? viewer : document.body;
    if (menu.parentElement !== host) host.append(menu);
    menu.showPopover();
    menu.style.left = `${Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8))}px`;
    menu.querySelector('[data-act]:not([hidden])').focus();
  };
  menu.addEventListener('toggle', (ev) => {
    if (ev.newState === 'closed' && (menu.contains(document.activeElement) || document.activeElement === document.body)) menuFrom?.focus();
  });
  const rightClick = (ev, a, from) => {
    if (ev.shiftKey) return;
    ev.preventDefault();
    const show = () => openMenu(a, ev.clientX, ev.clientY, from);
    // Firefox sends contextmenu while the button is still down, and letting go then counts as a click outside the
    // menu, which closes it at once: open it once the button is up
    if (ev.buttons) addEventListener('pointerup', () => setTimeout(show), { once: true });
    else show();
  };
  gallery.addEventListener('contextmenu', (ev) => {
    const a = ev.target.closest('a[data-piece]');
    if (a) rightClick(ev, a, a);
  });
  img.addEventListener('contextmenu', (ev) => rightClick(ev, links[at], viewer.querySelector('.close')));
  menu.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    act(el.dataset.act, menuFor, el);
    if (el.dataset.act === 'series' || el.dataset.act === 'shop') menu.hidePopover();
  });

  // a link to one piece (/work/collages#3, from "copy a link to it") opens it
  const linked = /^#(\d+)$/.exec(location.hash);
  if (linked && links[linked[1] - 1]) {
    at = linked[1] - 1;
    show(at);
    open();
  }
}

// [data-strip]: a product's pictures as small frames under its photo; clicking one shows it in the big frame.
// Each frame links to its picture, so without JS (or in a new tab) it still opens.
const strip = document.querySelector('[data-strip]');
const stripMain = document.querySelector('[data-strip-main] img.work');
if (strip && stripMain) {
  const frames = [...strip.querySelectorAll('a')];
  const count = document.querySelector('[data-strip-count]');
  const steps = [...document.querySelectorAll('[data-strip-step]')];
  let at = 0;
  const showFrame = (i) => {
    const a = frames[i];
    at = i;
    const thumb = a.querySelector('img');
    // the frame's own size first, so the big frame takes the new picture's shape before it loads
    stripMain.setAttribute('width', thumb.getAttribute('width'));
    stripMain.setAttribute('height', thumb.getAttribute('height'));
    stripMain.srcset = thumb.srcset;
    stripMain.src = a.href;
    stripMain.alt = a.dataset.alt;
    frames.forEach((f) => (f === a ? f.setAttribute('aria-current', 'true') : f.removeAttribute('aria-current')));
    count.textContent = `${i + 1} of ${frames.length}`;
    steps.forEach((b) => (b.disabled = at + +b.dataset.stripStep < 0 || at + +b.dataset.stripStep >= frames.length));
    a.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still ? 'auto' : 'smooth' });
  };
  frames.forEach((a, i) => a.addEventListener('click', (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return; // let new-tab clicks through
    ev.preventDefault();
    showFrame(i);
  }));
  // the arrows beside the strip step through the pictures; a frame scrolled out of sight comes back into view
  steps.forEach((b) => b.addEventListener('click', () => showFrame(at + +b.dataset.stripStep)));
  steps[0].disabled = true;
  // a mouse can drag the strip sideways (touch already swipes it); a drag never counts as a click on a frame
  strip.addEventListener('dragstart', (ev) => ev.preventDefault()); // the browser's own link drag would take over
  strip.addEventListener('pointerdown', (down) => {
    if (down.pointerType !== 'mouse' || down.button) return;
    const from = strip.scrollLeft;
    const move = (ev) => {
      if (!strip.classList.contains('dragging') && Math.abs(ev.clientX - down.clientX) < 5) return;
      strip.classList.add('dragging');
      strip.scrollLeft = from - (ev.clientX - down.clientX);
    };
    const up = () => {
      removeEventListener('pointermove', move);
      // the click that ends a drag lands after pointerup; let it pass the frames, then take their clicks back
      setTimeout(() => strip.classList.remove('dragging'));
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up, { once: true });
  });
}

// [data-closest] on the 404: offer the public page whose path is nearest the one asked for (placement.closestPath,
// over the sitemap). Shown only when a page is close enough to be a likely typo or old link.
const closest = document.querySelector('[data-closest]');
if (closest) {
  const asked = location.pathname.replace(/\.html$|\/$/g, '').toLowerCase();
  for (const el of document.querySelectorAll('[data-asked]')) el.textContent = location.pathname;
  fetch('/sitemap.xml')
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`sitemap ${r.status}`))))
    .then((xml) => {
      const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).filter((p) => p !== '/');
      const best = placement.closestPath(asked, paths);
      if (!best) return;
      const a = closest.querySelector('a');
      a.href = best;
      a.textContent = best.split('/').pop().replaceAll('-', ' ');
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
    // the kept words stay readable in place, but no longer toggle until "start over"
    for (const b of words) if (kept.includes(b)) b.setAttribute('aria-disabled', 'true'); else { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); }
    hint.textContent = `your poem: ${kept.map((b) => b.textContent).join(' ')}`;
    track('Blackout Poem', { words: kept.length });
  });
  blackout.querySelector('[data-reset]').addEventListener('click', () => {
    text.classList.remove('out');
    for (const b of words) { b.removeAttribute('tabindex'); b.removeAttribute('aria-hidden'); b.removeAttribute('aria-disabled'); b.setAttribute('aria-pressed', 'false'); }
    hint.textContent = 'tap the words you want to keep';
  });
  blackout.querySelector('.bo-bar').hidden = false;
}

// [data-peek]: my work's contents. Resting on a series' line (or tabbing to it) swaps the collage beside the list to
// that series' own board. The new board replaces the old at once, so there is never an empty frame or two collages
// at once (Joe, 2026-12-15: "stacking over each other"); then each of its pieces settles onto the page its own way:
// from its own direction and distance (8-24px), turned 3-12deg either way, a little big or small, at its own moment
// in the first 160ms, in three or four poses on twos with the collage's snap and jitter. Nothing slides in as one
// block or all from one side (Joe: "they all like shift in badly ... in the same direction"). The pointer rests 100ms
// first, so sweeping down the list swaps nothing. With reduced motion it simply swaps.
const peekBox = document.querySelector('[data-peek]');
if (peekBox) {
  const boards = [...peekBox.querySelectorAll('[data-peek-board]')];
  let shown = boards.find((b) => !b.hidden);
  const settle = (li) => {
    const angle = pick(0, 2 * Math.PI), far = pick(8, 24), turn = pick(3, 12) * either();
    const size = pick(-.06, .08), poses = Math.random() < .5 ? 3 : 4, c = pick(1.15, 1.9);
    li.animate(Array.from({ length: poses + 1 }, (_, i) => {
      const left = 1 - back(i / poses, c), j = i > 0 && i < poses ? 1 : 0;
      return {
        translate: `${(Math.cos(angle) * far * left + j * jitter(1.5)).toFixed(1)}px ${(Math.sin(angle) * far * left + j * jitter(1.5)).toFixed(1)}px`,
        rotate: `${(turn * left + j * jitter(.4)).toFixed(2)}deg`,
        scale: `${(1 + size * left).toFixed(3)}`,
        easing: 'steps(1, end)',
      };
    }), { duration: poses * POSE, delay: pick(0, 160), fill: 'backwards', composite: 'add' });
  };
  const swap = (slug) => {
    const next = boards.find((b) => b.dataset.peekBoard === slug);
    if (!next || next === shown) return;
    shown = next;
    for (const b of boards) {
      b.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      b.hidden = b !== next;
    }
    if (!still) next.querySelectorAll('[data-board] > li').forEach(settle);
  };
  let resting;
  const choose = (e) => {
    const a = e.target.closest?.('a[data-peek-for]');
    if (!a) return;
    clearTimeout(resting);
    if (e.type === 'focusin') swap(a.dataset.peekFor);
    else resting = setTimeout(() => swap(a.dataset.peekFor), 100);
  };
  peekBox.addEventListener('pointerover', choose);
  peekBox.addEventListener('pointerleave', () => clearTimeout(resting));
  peekBox.addEventListener('focusin', choose);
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

// [data-probably]: the footer's "Pearl is probably ... right now" (and the 404's note) picks one of her lines on each visit.
// One line for the whole page, so the note and the footer say the same thing.
const probablies = document.querySelectorAll('[data-probably]');
if (probablies.length) {
  const lines = JSON.parse(probablies[0].dataset.probably);
  const line = lines[Math.floor(Math.random() * lines.length)];
  for (const el of probablies) el.textContent = line;
}

// [data-stickers]: a sheet of her jewels. Drag one onto a page and it sticks on that page, so it turns with it
// in the notebook; drop it on the red table, or click it, and it sticks behind the pages (.stuck-layer). The
// collage is kept in this browser. Click a stuck jewel to peel it off. The sheet goes along as you read (Joe:
// it "disappears the second you go to the second page ... animate it, like going over to the new page").
const sheets = [...document.querySelectorAll('[data-stickers]')];
if (sheets.length) {
  const makeLayer = (parent) => {
    const el = document.createElement('div');
    el.className = 'stuck-layer';
    el.setAttribute('aria-hidden', 'true');
    parent.prepend(el);
    return el;
  };
  const pageLayer = makeLayer(document.querySelector('.wrap'));
  // jewels stuck on the table anywhere along the notebook's turning pin with it, so they stay put while its pages
  // turn instead of scrolling up under it ("I'd rather just have those be persistent while you're like doing the
  // scroll jacking", Joe, 2026-12-14)
  const turning = document.querySelector('[data-book]');
  const stage = turning?.querySelector('.stage');
  const pinLayer = stage && makeLayer(stage);
  const pinning = () => pinLayer && getComputedStyle(pinLayer).display !== 'none';
  const layerAt = (y) => {
    if (!pinning()) return pageLayer;
    const r = turning.getBoundingClientRect();
    return y >= r.top && y <= r.bottom ? pinLayer : pageLayer;
  };
  // paper a jewel can stick to: a notebook page (front or back of a leaf, or the left page), a spread's page, or the
  // footer, whose box lies over the table's layer and would take the click that peels it (last in the page, so
  // collages kept from before keep their indexes)
  const PAPER = '[data-book] .face, [data-book] .half.left, .spread .page, .colophon';
  const papers = [...document.querySelectorAll(PAPER)];
  const key = `stickers:${location.pathname.replace(/(index)?\.html$/, '')}`; // each page keeps its own collage
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]');
    } catch (err) {
      console.warn('stickers not read, starting a fresh collage:', err);
      return [];
    }
  };
  // one she has since taken off the sheet (unticked under Site details) stays off the page
  const saved = read().filter((s) => sheets[0].querySelector(`[data-name="${s.name}"]`));
  // with storage blocked (some private modes) the collage still works, it just isn't kept
  const save = () => { try { localStorage.setItem(key, JSON.stringify(saved)); } catch (err) { console.warn('stickers not kept:', err); } };
  // each jewel at its kind's middle step on the site's size scale (src/data/scale.ts, StickerSheet's data-w), 0.7 on phones
  const phoneSize = matchMedia('(max-width: 600px)');
  const sizeOf = (name) => Number(sheets[0].querySelector(`[data-name="${name}"]`).dataset.w) * (phoneSize.matches ? 0.7 : 1);
  // its height at that width: a bow is wider than it is tall, so centring it as a square held it off the pointer
  const heightOf = (name) => {
    const img = sheets[0].querySelector(`[data-name="${name}"] img`);
    return sizeOf(name) * (img.naturalHeight / img.naturalWidth || 1);
  };
  // what a screen reader hears as jewels go on and come off, and the sheet's "peel them all off" (shown while any are on)
  const stuckNow = new Set();
  const say = (text) => sheets.forEach((sheet) => { sheet.querySelector('[data-said]').textContent = text; });
  const showPeelAll = () => sheets.forEach((sheet) => { sheet.querySelector('[data-peel-all]').hidden = !stuckNow.size; });
  const labelOf = (name) => sheets[0].querySelector(`[data-name="${name}"]`).dataset.label;

  // Poofed away (Joe: "I want it like a fun animation for it to kind of disappear ... Everything should have a flourish"):
  // it squashes, then lifts off its own way (20-40px, up to 60deg off straight up), turning 15-45deg either way and
  // swelling 25-50% as it fades over its last three poses, while 4-6 tiny copies of it burst out and spin away. Seven
  // poses on twos, then it's gone.
  const poof = (img) => {
    if (still) { img.remove(); return; }
    const dir = pick(-60, 60) * Math.PI / 180, rise = pick(20, 40), turn = either() * pick(15, 45), grow = pick(.25, .5), n = 7;
    const ms = n * POSE;
    img.animate(Array.from({ length: n + 1 }, (_, i) => {
      if (i === 1) return { transform: `scale(1.12, .86)`, easing: 'steps(1, end)' };
      const t = Math.max(0, (i - 1) / (n - 1)) ** 1.5, j = i > 0 && i < n ? 1 : 0;
      return { transform: `translate(${(Math.sin(dir) * rise * t + j * jitter(1.5)).toFixed(1)}px, ${(-Math.cos(dir) * rise * t + j * jitter(1.5)).toFixed(1)}px) rotate(${(turn * t).toFixed(1)}deg) scale(${(1 + grow * t).toFixed(3)})`, easing: 'steps(1, end)' };
    }), { duration: ms, composite: 'add', fill: 'forwards' });
    fade(img, 1, 0, 3 * POSE, ms - 3 * POSE);
    const size = img.offsetWidth;
    for (let k = 0, bits = Math.round(pick(4, 6)); k < bits; k++) {
      const bit = Object.assign(img.cloneNode(), { className: 'poof-bit' });
      const w = pick(14, 20), a = (k / bits) * 2 * Math.PI + jitter(.5), far = pick(25, 60), spin = either() * pick(90, 270);
      bit.style.cssText = `position:absolute;width:${w}px;left:${img.offsetLeft + size / 2 - w / 2}px;top:${img.offsetTop + img.offsetHeight / 2 - w / 2}px;pointer-events:none;z-index:6`;
      img.after(bit);
      const m = Math.round(pick(4, 6));
      bit.animate(Array.from({ length: m + 1 }, (_, i) => {
        const t = 1 - (1 - i / m) ** 2;
        return { transform: `translate(${(Math.cos(a) * far * t).toFixed(1)}px, ${(Math.sin(a) * far * t - 10 * Math.sin(t * Math.PI)).toFixed(1)}px) rotate(${(spin * t).toFixed(0)}deg) scale(${(1 - .6 * t).toFixed(2)})`, easing: 'steps(1, end)' };
      }), { duration: m * POSE, delay: POSE, fill: 'both' }).finished.then(() => bit.remove());
      fade(bit, 1, 0, 2 * POSE, (m - 1) * POSE);
    }
    setTimeout(() => img.remove(), ms);
  };
  // Stuck on: a jewel from a click flies from its spot on the sheet to where it lands along its own arc (30-90px high,
  // turning 8-25deg either way), and one dropped there presses down; both land with the snap and a squash that keeps
  // its volume, on twos
  const land = (img, origin) => {
    if (still) return;
    const c = pick(1.2, 1.8), turn = either() * pick(8, 25);
    if (origin) {
      const a = origin.getBoundingClientRect(), b = img.getBoundingClientRect();
      const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
      const high = pick(30, 90), n = Math.round(pick(7, 10)), small = a.width / b.width;
      img.animate(Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n, e = back(t, c), arc = Math.sin(Math.min(t / .85, 1) * Math.PI) * high;
        const squash = i === n - 1 ? [1.1, .9] : [1, 1], s = small + (1 - small) * Math.min(1, e);
        return { transform: `translate(${(dx * (1 - e)).toFixed(1)}px, ${(dy * (1 - e) - arc).toFixed(1)}px) rotate(${(turn * (1 - e)).toFixed(1)}deg) scale(${(s * squash[0]).toFixed(3)}, ${(s * squash[1]).toFixed(3)})`, easing: 'steps(1, end)' };
      }), { duration: n * POSE, composite: 'add' });
      return;
    }
    const big = pick(.18, .32), n = 6;
    img.animate(Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, e = back(t, c), squash = i === n - 1 ? [1.08, .92] : [1, 1];
      return { transform: `scale(${((1 + big - big * e) * squash[0]).toFixed(3)}, ${((1 + big - big * e) * squash[1]).toFixed(3)}) rotate(${(turn * (1 - e)).toFixed(2)}deg)`, easing: 'steps(1, end)' };
    }), { duration: n * POSE, composite: 'add' });
    fade(img, .001, 1, POSE);
  };

  // x from the page's centre line, so a jewel stays put as the window changes width; y from the layer's top
  const stick = (s, landing, origin) => {
    const img = document.createElement('img');
    // the sheet's own copies, at a sticker's size
    const from = sheets[0].querySelector(`[data-name="${s.name}"] img`);
    img.srcset = from.getAttribute('srcset');
    img.sizes = `${sizeOf(s.name)}px`;
    img.src = from.getAttribute('src');
    img.alt = '';
    // peeled off with a poof, so a click never just blinks it out (Joe: "it's supposed to do a little animation, but
    // sometimes they just disappear")
    img.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (img.dataset.peeling != null) return;
      img.dataset.peeling = '';
      saved.splice(saved.indexOf(s), 1);
      save();
      stuckNow.delete(img);
      showPeelAll();
      say(`${labelOf(s.name)} peeled off`);
      poof(img);
    });
    if (s.on != null) {
      // on a page: kept as a share of the page's size, so it stays on the same spot of the paper
      const paper = papers[s.on];
      if (!paper) { console.warn('sticker page gone, dropping it:', s); saved.splice(saved.indexOf(s), 1); save(); return; }
      img.className = 'stuck-on';
      img.style.cssText = `left:${s.x}%;top:${s.y}%;rotate:${s.r}deg;width:${sizeOf(s.name)}px`;
      paper.append(img);
    } else {
      img.style.cssText = `left:calc(50% + ${s.x}px);top:${s.y}px;rotate:${s.r}deg;width:${sizeOf(s.name)}px`;
      // a jewel pinned with the notebook goes back beside it, or onto the table where the notebook isn't pinned
      (s.pin && pinning() ? pinLayer : pageLayer).append(img);
    }
    stuckNow.add(img);
    showPeelAll();
    if (landing) land(img, origin);
  };
  const place = (name, clientX, clientY, onto, origin) => {
    const SIZE = sizeOf(name), HIGH = heightOf(name);
    const paper = onto?.closest(PAPER);
    track('Sticker Placed', { sticker: name, on: paper ? 'page' : 'table' });
    if (paper) {
      const box = paper.getBoundingClientRect();
      // the whole jewel stays on the paper
      const share = (v, size, own) => Math.round(Math.min(Math.max(v - own / 2, 0), size - own) / size * 1000) / 10;
      const s = { name, on: papers.indexOf(paper), x: share(clientX - box.left, box.width, SIZE), y: share(clientY - box.top, box.height, HIGH), r: Math.round(Math.random() * 40 - 20) };
      stick(s, true, origin);
      saved.push(s);
      say(`${labelOf(name)} stuck on the page`);
      return save();
    }
    const layer = layerAt(clientY);
    const box = layer.getBoundingClientRect();
    // on the pinned layer it lands on the screen where it's dropped: the stage may not be pinned yet, so keep it on it
    const y = Math.round(clientY - box.top - HIGH / 2);
    const s = { name, x: Math.round(clientX - (box.left + box.width / 2) - SIZE / 2), y: layer === pinLayer ? Math.min(Math.max(y, 0), Math.round(box.height - HIGH)) : y, r: Math.round(Math.random() * 40 - 20), pin: layer === pinLayer };
    stick(s, true, origin);
    saved.push(s);
    say(`${labelOf(name)} stuck beside the page`);
    save();
  };
  sheets.forEach((sheet) => sheet.querySelector('[data-peel-all]').addEventListener('click', () => {
    saved.length = 0;
    save();
    // every jewel poofs, in no order, 40-120ms apart (the last within about 600ms)
    const gap = Math.min(pick(40, 120), 600 / Math.max(1, stuckNow.size));
    [...stuckNow].sort(() => Math.random() - .5).forEach((img, k) => setTimeout(() => poof(img), still ? 0 : k * gap * pick(.7, 1.3)));
    stuckNow.clear();
    showPeelAll();
    say('all peeled off');
    // the button hides itself, so the focus goes back to the sheet's first jewel
    sheet.querySelector('button[data-name]').focus();
  }));
  const placeInMargin = (name, origin) => {
    const SIZE = sizeOf(name);
    const page = document.querySelector('main').getBoundingClientRect();
    // a spot no decoration lies over (the notebook's pinned collage sits above this layer), so the jewel is
    // seen landing and a click can peel it off. Sampled across the jewel, since one isn't square and its middle
    // isn't the spot it's placed at.
    const clear = ({ x, y }) => [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => !document.elementFromPoint(x + i * SIZE / 3, y + j * SIZE / 3)?.closest('.deco')));
    const screen = { width: innerWidth, height: innerHeight };
    // mostly on the sheet's side of the screen, so the jewel's flight isn't across the whole page
    const sheetLeft = origin ? origin.getBoundingClientRect().left < innerWidth / 2 : Math.random() < .5;
    const side = () => { let first = true; return () => (first ? ((first = false), (Math.random() < .75) === sheetLeft ? .2 : .8) : Math.random()); };
    for (let tries = 0; tries < 12; tries++) {
      const spot = placement.marginSpot(page, screen, SIZE, side());
      if (clear(spot)) return place(name, spot.x, spot.y, null, origin);
    }
    // 12 random spots all covered (about one click in 30,000 on CI's screen): every spot on a grid of the margin
    // before landing under a decoration, which happens only when no part of the margin is clear
    const steps = Array.from({ length: 11 }, (_, k) => k / 10.5);
    for (const side of [0.25, 0.75]) for (const across of steps) for (const down of steps) {
      const rolls = [side, across, down];
      const spot = placement.marginSpot(page, screen, SIZE, () => rolls.shift());
      if (clear(spot)) return place(name, spot.x, spot.y, null, origin);
    }
    const spot = placement.marginSpot(page, screen, SIZE);
    return place(name, spot.x, spot.y, null, origin);
  };
  // a table jewel kept from before, lying along the notebook's turning, moves onto its pinned layer, where it'd land now
  if (pinning()) {
    const along = turning.getBoundingClientRect().top - pageLayer.getBoundingClientRect().top;
    let moved = false;
    for (const s of saved) {
      if (s.on != null || s.pin || s.y < along || s.y > along + turning.offsetHeight) continue;
      Object.assign(s, { pin: true, y: Math.min(Math.max(Math.round((s.y - along) % stage.offsetHeight), 0), stage.offsetHeight - sizeOf(s.name)) });
      moved = true;
    }
    if (moved) save();
  }
  saved.forEach((s) => stick(s, false));

  // Peeling one off the sheet (Joe: "I want to be able to click it, hold it, and drag it to where I want"): pressed, the
  // jewel peels up off the sheet from a corner and comes away under the pointer; dragged, it follows the pointer 1:1;
  // let go, it presses down there. A click without a drag picks it up instead: it rides on the pointer until the next
  // click puts it down (back on the sheet, or Esc, returns it). The keyboard and screen readers, which can't point,
  // put it in the margin of what's on screen. The browser's own image drag is off, so it never takes the pointer.
  let carried = null;
  const lift = (button, x, y) => {
    const img = button.querySelector('img');
    const ghost = Object.assign(img.cloneNode(), { className: 'sticker-ghost' });
    const SIZE = sizeOf(button.dataset.name), HIGH = heightOf(button.dataset.name);
    ghost.style.width = `${SIZE}px`;
    ghost.removeAttribute('srcset');
    ghost.src = img.currentSrc || img.src;
    document.body.append(ghost);
    const at = (px, py) => { ghost.style.translate = `${px - SIZE / 2}px ${py - HIGH / 2}px`; };
    at(x, y);
    button.classList.add('peeled');
    if (!still) {
      // from its place on the sheet to under the pointer, tipping up off the sheet from a corner, on twos
      const r = img.getBoundingClientRect(), small = r.width / SIZE;
      const dx = r.left + r.width / 2 - x, dy = r.top + r.height / 2 - y;
      const tip = either() * pick(18, 32), turn = either() * pick(6, 16), n = Math.round(pick(4, 5));
      ghost.animate(Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n, e = back(t, pick(1.2, 1.6)), up = Math.sin(t * Math.PI);
        return { transform: `translate(${(dx * (1 - e)).toFixed(1)}px, ${(dy * (1 - e) - 10 * up).toFixed(1)}px) perspective(400px) rotateX(${(tip * up).toFixed(1)}deg) rotate(${(turn * (1 - e)).toFixed(1)}deg) scale(${(small + (1 - small) * Math.min(e, 1.08)).toFixed(3)})`, easing: 'steps(1, end)' };
      }), { duration: n * POSE });
    }
    return { ghost, at, button, name: button.dataset.name };
  };
  const putBack = (c) => { c.ghost.remove(); c.button.classList.remove('peeled'); };
  const drop = (c, x, y) => {
    putBack(c);
    const onto = document.elementFromPoint(x, y);
    if (!onto?.closest('[data-stickers]')) place(c.name, x, y, onto);
  };
  addEventListener('pointermove', (e) => carried?.at(e.clientX, e.clientY));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && carried) { putBack(carried); carried = null; } });
  // carrying one: the next press anywhere puts it down there (a press back on the sheet returns it)
  addEventListener('pointerdown', (e) => {
    if (!carried) return;
    e.preventDefault();
    e.stopPropagation();
    const c = carried;
    carried = null;
    drop(c, e.clientX, e.clientY);
  }, true);
  for (const sheet of sheets) {
    sheet.addEventListener('dragstart', (ev) => ev.preventDefault());
    sheet.addEventListener('pointerdown', (ev) => {
      const button = ev.target.closest('button[data-name]');
      if (!button || ev.button) return;
      ev.preventDefault(); // no text selection or image drag while it's held
      const from = [ev.clientX, ev.clientY];
      const held = lift(button, ev.clientX, ev.clientY);
      let moved = false;
      const move = (e) => {
        if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) >= 6) moved = true;
        held.at(e.clientX, e.clientY);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', (e) => {
        removeEventListener('pointermove', move);
        if (moved) drop(held, e.clientX, e.clientY);
        else carried = held;
      }, { once: true });
      addEventListener('pointercancel', () => { removeEventListener('pointermove', move); putBack(held); }, { once: true });
    });
    // a long press on a tablet drags the jewel, not the browser's save-image menu
    sheet.addEventListener('contextmenu', (ev) => ev.preventDefault());
    // a click, a tap, Enter or Space, a screen reader: no drag, so it goes in the margin of what's on screen
    sheet.addEventListener('click', (ev) => {
      const button = ev.target.closest('button[data-name]');
      if (button && ev.detail === 0) placeInMargin(button.dataset.name, button);
    });
  }

  const wide = matchMedia('(min-width: 761px)');
  // Is any of her words or pictures under the sheet? Sampled across it, looking past the sheet and the collage, so a
  // page lying under another one doesn't count.
  const WORDS = 'h1, h2, h3, p, li, blockquote, figure, picture, img, .taped, a';
  // A point off the screen has nothing under it for elementsFromPoint, so there it asks which of the page's
  // words and pictures have their box over the point (a tall spread's corner is still below the screen when
  // the sheet hops to it).
  const boxesUnder = (sheet, x, y) => [...(sheet.closest('.spread, .nb') ?? document).querySelectorAll(WORDS)]
    .filter((el) => !sheet.contains(el) && !el.closest('.deco, .stuck-on, .sticker-sheet'))
    .filter((el) => { const b = el.getBoundingClientRect(); return b.width && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom; });
  const covers = (sheet) => {
    for (const [x, y] of placement.samplePoints(sheet.getBoundingClientRect())) {
      const onScreen = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight;
      const under = onScreen ? document.elementsFromPoint(x, y).find((el) => !sheet.contains(el) && !el.closest('.deco, .sticker')) : boxesUnder(sheet, x, y).at(-1);
      if (!under?.closest(WORDS) || under.closest('.deco, .stuck-on, .sticker-sheet')) continue;
      return true;
    }
    return false;
  };
  // The sheet goes along as you read: to the first of its seats ([host, on the right?]) where it covers
  // nothing, flying there lifted and landing with a small overshoot, on twos. No seat free: it stays put.
  const follow = (sheet, seats, fly = true) => {
    const from = sheet.getBoundingClientRect();
    const was = [sheet.parentElement, sheet.classList.contains('at-lr')];
    const free = seats.find(([host, right]) => {
      if (sheet.parentElement !== host) host.append(sheet);
      sheet.classList.toggle('at-lr', right);
      return !covers(sheet);
    });
    if (!free) { if (sheet.parentElement !== was[0]) was[0].append(sheet); sheet.classList.toggle('at-lr', was[1]); }
    if (!fly || still) return !!free;
    const to = sheet.getBoundingClientRect();
    const dx = from.left - to.left, dy = from.top - to.top;
    sheet.animate(Array.from({ length: 9 }, (_, i) => {
      const t = i / 8, e = 1 + 2.45 * (t - 1) ** 3 + 1.45 * (t - 1) ** 2;
      const lift = Math.sin(Math.min(t / .8, 1) * Math.PI);
      return { transform: `translate(${(dx * (1 - e)).toFixed(1)}px, ${(dy * (1 - e) - 26 * lift).toFixed(1)}px) rotate(${(7 * lift).toFixed(2)}deg) scale(${(1 + .06 * lift).toFixed(3)})`, easing: 'steps(1, end)' };
    }), { duration: 700, composite: 'add' });
    return !!free;
  };

  // In the open notebook the sheet lies over the pages, above every turning leaf, at the book's lower left
  // or right corner; as each page lands it lifts and sticks down again on the new spread.
  const book = document.querySelector('[data-book]');
  const nb = book?.querySelector('.nb');
  const bookSheet = nb && sheets.find((el) => el.closest('.home-about'));
  if (bookSheet) {
    const home = bookSheet.parentElement;
    const seat = () => {
      if (wide.matches && root.hasAttribute('data-book-live')) follow(bookSheet, [[nb, false], [nb, true]], false);
      else { home.append(bookSheet); bookSheet.classList.remove('at-lr'); }
    };
    seat();
    wide.addEventListener('change', seat);
    book.addEventListener('laid', seat);
    book.addEventListener('spread', () => { if (bookSheet.parentElement === nb) follow(bookSheet, [[nb, false], [nb, true]]); });
  }

  // On /about it hops to the spread you're reading: the first page's lower left or the last page's lower right.
  const follower = sheets.find((el) => el.parentElement.matches('.spread .page'));
  if (follower) {
    let at = follower.closest('.spread');
    const reading = new IntersectionObserver((entries) => {
      const now = entries.find((e) => e.isIntersecting)?.target;
      if (!now || now === at || !wide.matches) return;
      // reading by keyboard: a hop ahead of the focus would put the sheet's buttons in the Tab order a second time
      if (document.activeElement?.matches(':focus-visible') && !follower.contains(document.activeElement)) return;
      if (follow(follower, [[now.querySelector('.page'), false], [now.querySelector('.page:last-of-type'), true]])) at = now;
    }, { rootMargin: '-45% 0px -45% 0px' });
    document.querySelectorAll('.spread').forEach((el) => reading.observe(el));
  }
}

// The collage moving (in its own scope): with reduced motion or no JS every piece sits still where it lands.
// Joe's picks (DECISIONS.md, 2026-12-10): margin pieces paste in as the page loads and as you scroll,
// then keep moving at the edges; the notebook's own jewels pin with it and move only when a page turns;
// her typewriter types her hello; titles are rubber-stamped in.
// Rules (web-motion.md, paper kit; the pasteup collage rules): on twos (12 poses a second), a little
// jitter on the in-between poses only, an easeOutBack snap of about 8%, one piece at a time at uneven
// gaps, never more than 3 moving at once. Her work and her words never move.
(() => {
const out = (t) => 1 - (1 - t) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;
const MAX_MOVING = 3;
const movingCount = () => document.querySelectorAll('[data-moving]').length;

let moves = 0;
// Plays stepped poses from pose(t) -> { x, y, r, sx, sy }, added on top of the piece's own place and turn.
function play(el, seconds, pose, onEnd) {
  const n = Math.max(2, Math.round(seconds * FPS));
  const frames = Array.from({ length: n + 1 }, (_, i) => {
    const p = { x: 0, y: 0, r: 0, sx: 1, sy: 1, ...pose(i / n) };
    const j = i > 0 && i < n;
    return {
      transform: `translate(${(p.x + (j ? jitter(1.5) : 0)).toFixed(1)}px, ${(p.y + (j ? jitter(1.5) : 0)).toFixed(1)}px) rotate(${(p.r + (j ? jitter(0.4) : 0)).toFixed(2)}deg) scale(${p.sx.toFixed(3)}, ${p.sy.toFixed(3)})`,
      easing: 'steps(1, end)',
    };
  });
  // each move flags the piece with its own id: a cancelled move settles after the poke that cancelled it has
  // started, and must not clear that one's flag
  const id = String(++moves);
  el.dataset.moving = id;
  const anim = el.animate(frames, { duration: seconds * 1000, composite: 'add' });
  const done = () => { if (el.dataset.moving === id) delete el.dataset.moving; };
  anim.finished.then(() => { done(); onEnd?.(); }, done);
  return anim;
}

// A turned piece stays turned: the turn folds into its resting angle when the move ends.
// A settling sticker transitions its rotate, so the new angle is written with transitions off, or it snaps
// back to the old one and turns again.
const commitTurn = (el, degrees) => {
  const now = parseFloat(getComputedStyle(el).getPropertyValue('--r')) || 0;
  el.style.transition = 'none';
  el.style.setProperty('--r', `${now + degrees}deg`);
  el.getBoundingClientRect();
  el.style.transition = '';
};

// Each kind of piece has its own small move.
const kindOf = (el) => {
  const file = (el.getAttribute('src') || '').split('/').pop();
  if (/^bow/.test(file)) return 'sway';
  if (/^tape/.test(file)) return 'lift';
  if (/^(star|stars|sequin|gem|flower|heart-gem)/.test(file)) return 'turn';
  if (/^(blob|postcard|notepad|notebook)/.test(file)) return 'press';
  if (/^scissors/.test(file)) return 'snip';
  return 'hop';
};
// Every play picks its own amounts, so no two pieces, and no piece twice, move alike (Joe, 2026-12-15: "They all look
// like animate the same way ... I want them to feel a bit more random"; "Right now it's too prescriptive").
const gestures = {
  sway: (el) => {
    const a = either() * pick(5, 11), swings = pick(2, 3.5);
    return play(el, pick(.9, 1.4), (t) => ({ r: a * Math.sin(t * Math.PI * swings) * (1 - t), x: a * .3 * Math.sin(t * Math.PI * swings) * (1 - t) }));
  },
  lift: (el) => {
    const up = pick(3, 8), tip = either() * pick(3, 8), peak = pick(.35, .55), c = pick(1.1, 1.9);
    return play(el, pick(.8, 1.2), (t) => { const u = t < peak ? out(t / peak) : 1 - back((t - peak) / (1 - peak), c); return { y: -up * u, r: tip * u, sx: 1 + .03 * u, sy: 1 + .03 * u }; });
  },
  turn: (el) => {
    const d = either() * pick(15, 50), c = pick(1.1, 2);
    return play(el, pick(.45, .8), (t) => ({ r: d * back(t, c) }), () => commitTurn(el, d));
  },
  press: (el) => {
    const up = pick(4, 9), tip = either() * pick(1, 4), grow = pick(.03, .07), peak = pick(.3, .5), c = pick(1.1, 1.9);
    return play(el, pick(.7, 1.1), (t) => { const u = t < peak ? out(t / peak) : 1 - back((t - peak) / (1 - peak), c); return { y: -up * u, r: tip * u, sx: 1 + grow * u, sy: 1 + grow * u }; });
  },
  snip: (el) => {
    const a = pick(5, 9), b = pick(3, 6), cuts = Math.round(pick(2, 3));
    const poses = [0, ...Array.from({ length: cuts }, () => [-a, b]).flat(), 0];
    return play(el, pick(.55, .85), (t) => ({ r: poses[Math.min(poses.length - 1, Math.floor(t * poses.length))] }));
  },
  // a hop, then a squash that keeps its volume
  hop: (el) => {
    const h = pick(8, 20), drift = jitter(6), air = pick(.45, .62), squash = pick(.05, .12);
    return play(el, pick(.6, .9), (t) => {
      if (t < air) return { y: -h * Math.sin((t / air) * Math.PI), x: drift * (t / air) };
      const u = Math.sin(((t - air) / (1 - air)) * Math.PI);
      return { x: drift * (1 - (t - air) / (1 - air)), sx: 1 + squash * .7 * u, sy: 1 - squash * u };
    });
  },
};
const gesture = (el) => gestures[kindOf(el)](el);

// Four ways a piece comes onto the page, each with its own angle, distance, turn, snap and pose count, so a screenful
// never clinks in alike (Joe, 2026-12-15: "they like all clink in the same way. I need it to feel more random and
// different and kind of change"): slid in from somewhere off its side, dropped and pressed flat, slapped down from
// above the page, or tipped up onto its corner and laid down.
const entrances = [
  (el, done) => {
    const side = el.classList.contains('l') ? -1 : 1, angle = pick(-50, 50) * Math.PI / 180, dist = pick(90, 200);
    const dx = side * dist * Math.cos(angle), dy = dist * Math.sin(angle), turn = either() * pick(8, 28), c = pick(1.1, 1.9);
    return play(el, pick(.45, .75), (t) => { const e = back(t, c); return { x: dx * (1 - e), y: dy * (1 - e), r: turn * (1 - e) }; }, done);
  },
  (el, done) => {
    const fall = pick(40, 110), turn = either() * pick(4, 16), squash = pick(.08, .16), land = pick(.55, .7);
    return play(el, pick(.5, .75), (t) => {
      if (t < land) { const u = (t / land) ** 2; return { y: -fall * (1 - u), r: turn * (1 - u) }; }
      const u = Math.sin(((t - land) / (1 - land)) * Math.PI);
      return { sx: 1 + squash * .7 * u, sy: 1 - squash * u };
    }, done);
  },
  (el, done) => {
    const big = pick(.25, .5), turn = either() * pick(10, 35), c = pick(1.2, 2);
    return play(el, pick(.35, .55), (t) => { const e = back(t, c); return { sx: 1 + big * (1 - e), sy: 1 + big * (1 - e), r: turn * (1 - e), y: -12 * (1 - e) }; }, done);
  },
  (el, done) => {
    const tip = either() * pick(25, 55), rise = pick(10, 30), c = pick(1.1, 1.7);
    return play(el, pick(.5, .8), (t) => { const e = back(t, c); return { y: rise * (1 - e), r: tip * (1 - e), sx: .85 + .15 * e, sy: .85 + .15 * e }; }, done);
  },
];
const entrance = (el, done) => entrances[Math.floor(Math.random() * entrances.length)](el, done);

if (!still && 'IntersectionObserver' in window) {
  // ---- Paste-up: each margin piece waits off its mark, then comes onto the page its own way (`entrances`),
  // top to bottom, one at a time at uneven gaps. The ones on screen at load come in right after it.
  // Pieces scrapbook.js stepped aside (beside the pinned notebook) stay out.
  const pieces = [...document.querySelectorAll('.scatter:not(.pinned) .piece')].filter((el) => el.style.visibility !== 'hidden');
  const queue = [];
  const pump = () => {
    if (!queue.length) return;
    // the 3 at once counts every move on the page, the edges' and pokes' too; when it's full, look again soon,
    // since those moves don't call back here when they end
    if (movingCount() >= MAX_MOVING) return void setTimeout(pump, 150);
    const el = queue.shift();
    el.classList.remove('wait');
    entrance(el, pump);
    // a lead and the ones after it, never an even stagger
    setTimeout(pump, 90 + Math.random() * 220);
  };
  pieces.forEach((el) => el.classList.add('wait'));
  const arrive = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      .forEach((e) => { arrive.unobserve(e.target); queue.push(e.target); });
    pump();
  }, { rootMargin: '0px 0px -6% 0px' });
  // a beat after load, so the page is there first and the pieces arrive onto it
  setTimeout(() => pieces.forEach((el) => arrive.observe(el)), 250);

  // ---- Life at the edges: every 1.2-3.2 s one piece on screen makes its move, never more than 3 at once.
  // Not the notebook's pieces (that screen holds still while it's pinned) and never tape on her work.
  const actors = [...document.querySelectorAll('.deco, .sticker, .desk .obj:not(.print) > img')]
    .filter((el) => !el.closest('[data-book], .taped, .tiles'));
  const onScreen = new Set();
  const watch = new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target))));
  actors.forEach((el) => watch.observe(el));
  const tick = () => {
    setTimeout(tick, 1200 + Math.random() * 2000);
    if (document.hidden || movingCount() >= MAX_MOVING) return;
    const pool = [...onScreen].filter((el) => !('moving' in el.dataset) && !el.closest('.piece.wait') && !el.matches(':hover') && el.checkVisibility?.({ visibilityProperty: true }) !== false);
    if (pool.length) gesture(pool[Math.floor(Math.random() * pool.length)]);
  };
  setTimeout(tick, 2500);

  // ---- The desk's own: every 1-2.5 s one of its links (a tool or a taped print) tips 5-9deg and settles back,
  // so the way in keeps catching the eye (Joe, 2026-12-11: "slightly more movement ... I don't want it too busy").
  const deskPieces = [...document.querySelectorAll('.desk .obj > img, .desk .obj .photo')];
  if (deskPieces.length) {
    const tip = (el) => {
      const d = (Math.random() < .5 ? -1 : 1) * (5 + Math.random() * 4);
      return play(el, .9, (t) => ({ r: t < .4 ? d * out(t / .4) : d * (1 - back((t - .4) / .6)) }));
    };
    const deskTick = () => {
      setTimeout(deskTick, 1000 + Math.random() * 1500);
      if (document.hidden || movingCount() >= MAX_MOVING) return;
      const pool = deskPieces.filter((el) => onScreenDesk.has(el.closest('.obj')) && !('moving' in el.dataset) && !el.closest('.obj').matches(':hover'));
      if (pool.length) tip(pool[Math.floor(Math.random() * pool.length)]);
    };
    const onScreenDesk = new Set();
    const watchDesk = new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? onScreenDesk.add(e.target) : onScreenDesk.delete(e.target))));
    deskPieces.forEach((el) => watchDesk.observe(el.closest('.obj')));
    setTimeout(deskTick, 1800);
  }

  // ---- The notebook's own jewels: pinned with it, they move only when a page turns (scrapbook.js hides a
  // turned page's front), one or two of them, on the frame it lands.
  const pinned = document.querySelector('.scatter.pinned');
  const book = pinned?.closest('[data-book]');
  if (book) {
    const fronts = [...book.querySelectorAll('.leaf .front')];
    const jewels = [...pinned.querySelectorAll('.deco')];
    let turned = 0;
    addEventListener('scroll', () => requestAnimationFrame(() => {
      const now = fronts.filter((f) => f.style.visibility === 'hidden').length;
      if (now === turned) return;
      turned = now;
      jewels.filter((el) => !('moving' in el.dataset)).sort(() => Math.random() - .5).slice(0, 1 + (Math.random() < .5))
        .forEach((el, i) => setTimeout(() => { if (movingCount() < MAX_MOVING) gesture(el); }, i * (120 + Math.random() * 160)));

    }), { passive: true });
  }
}

// ---- Poke a piece of collage, in the margin or on a page, and it peels up and sticks back down at a new angle
// (with reduced motion, it just turns).
document.addEventListener('click', (ev) => {
  const el = ev.target.closest?.('.deco, .sticker');
  if (!el || el.closest('a')) return;
  // a poke wins over an edge gesture already playing, so a click never does nothing
  el.getAnimations().forEach((anim) => anim.cancel());
  const d = (Math.random() < .5 ? -1 : 1) * (12 + Math.random() * 20);
  if (still) return commitTurn(el, d);
  play(el, .7, (t) => {
    if (t < .4) { const u = out(t / .4); return { y: -18 * u, r: d * .5 * u, sx: 1 + .08 * u, sy: 1 + .08 * u }; }
    const e = back((t - .4) / .6);
    return { y: -18 * (1 - e), r: lerp(d * .5, d, e), sx: lerp(1.08, 1, e), sy: lerp(1.08, 1, e) };
  }, () => commitTurn(el, d));
});

// ---- [data-typewriter]: her typewriter types her hello, key by key, and the machine jolts on
// each key. The untyped rest holds its place, unseen, so nothing reflows, and the line is always all there for screen readers.
const typer = document.querySelector('[data-typewriter]');
// every time the home page loads (Joe: "weren't we going to type out the typewriter? ... animate up and type that out")
if (typer && !still) {
  const machine = typer.parentElement.querySelector('.typewriter');
  // every run of text types in turn, so links inside the note stay links; the 404's guess
  // ([data-closest]) isn't known yet and just appears once it is, and the editor's script (Tina's island
  // bootstrap, inside the paper) is code, not words
  const walker = document.createTreeWalker(typer, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.textContent.trim() && !n.parentElement.closest('[data-closest], script') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const runs = [];
  while (walker.nextNode()) runs.push(walker.currentNode);
  const lines = runs.map((node) => {
    const text = node.textContent;
    const done = document.createElement('span');
    const rest = document.createElement('span');
    rest.className = 'untyped';
    rest.textContent = text;
    node.replaceWith(done, rest);
    return { text, done, rest, block: done.parentElement.closest('h1, p') };
  });
  const total = lines.reduce((n, l) => n + l.text.length, 0);
  // the whole hello types in about 2.5 s, however long Pearl makes it
  const keyGap = Math.min(70, 2200 / total);
  // each key's time is set up front and typing follows the clock, so a busy page whose timers fire late catches up
  // on the keys it owes instead of running long
  const keys = [];
  let time = 500;
  lines.forEach((l, i) => {
    if (i > 0) time += l.block === lines[i - 1].block ? keyGap : 200; // a short breath between lines, none where a link carries on the line
    for (let at = 1; at <= l.text.length; at++) {
      keys.push({ l, at, time });
      const ch = l.text[at - 1];
      if (at < l.text.length) time += /[.,!?]/.test(ch) ? keyGap * 4 : keyGap * (.6 + Math.random() * .8);
    }
  });
  const start = performance.now();
  let next = 0;
  const type = () => {
    const now = performance.now() - start;
    let jolt = false;
    while (next < keys.length && keys[next].time <= now) {
      const { l, at } = keys[next++];
      l.done.textContent = l.text.slice(0, at);
      l.rest.textContent = l.text.slice(at);
      jolt ||= Boolean(l.text[at - 1].trim());
    }
    if (jolt && machine) machine.animate([{ transform: 'translateY(2px)' }, { transform: 'none' }], { duration: 70, composite: 'add' });
    // rounded up to a whole millisecond: a fraction of one can run at once without the clock moving, and loop
    if (next < keys.length) setTimeout(type, Math.max(1, Math.ceil(keys[next].time - now)));
  };
  setTimeout(type, 500);
}

// ---- Titles are rubber-stamped onto the page as they scroll into view: a little big and turned, then
// pressed down. Titles already on screen at load stay put, so the page's first paint is its finished paint.
const titles = [...document.querySelectorAll('main h1, main h2')].filter((el) => {
  if (el.closest('[data-typewriter]')) return false;
  const r = el.getBoundingClientRect();
  return r.top >= innerHeight || r.bottom <= 0;
});
if (!still && 'IntersectionObserver' in window && titles.length) {
  titles.forEach((el) => el.classList.add('unstamped'));
  const stamp = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    stamp.unobserve(e.target);
    setTimeout(() => {
      e.target.classList.replace('unstamped', 'stamped');
      // each title its own stamp: how big it starts, which way and how far it's turned, a little jitter between poses
      const big = pick(.12, .24), turn = pick(3, 8) * either(), c = pick(1.2, 1.8);
      e.target.animate(Array.from({ length: 7 }, (_, i) => {
        const p = back(i / 6, c), j = i > 0 && i < 6 ? jitter(.4) : 0;
        return { transform: `scale(${(1 + big - big * p).toFixed(3)}) rotate(${(turn * (1 - p) + j).toFixed(2)}deg)`, easing: 'steps(1, end)' };
      }), { duration: 500, composite: 'add' });
      fade(e.target, .001, 1, POSE);
    }, 120);
  }), { rootMargin: '0px 0px -10% 0px' });
  setTimeout(() => titles.forEach((el) => stamp.observe(el)), 200);
}

// ---- One lift-off and one peel for everything you can point at (Joe, DECISIONS.md 2026-12-15: "consistent across the
// whole site", on twos, "a shadow underneath"). Cards, tiles, covers, products, board pieces and the desk lift with the
// desk light (A): up 8px over a growing soft shadow, three poses in with a small overshoot, two out. Loose collage
// (margin and page pieces, stickers, stuck jewels) peels instead (B): it tips up from a corner. Each piece has its own
// peel (corner, tip, turn, lift, overshoot), so no two move alike (Joe: they looked like "low effort clones"). Only the
// picture moves, never the link it's in, so the pointer stays on it; both are added on top of a piece's own place,
// turn and moves. Pointer devices only, and keyboard focus for the links; nothing with reduced motion.
if (!still && matchMedia('(hover: hover)').matches) {
  const RISE = [.55, 1.12, 1], FALL = [.45, 0];
  const LIFTS = [
    ['.tiles a, [data-board] > li:not(.thing) > a', 'img, .paper'],
    ['.cover-link', ':scope > *'],
    ['.shelf li a', '.mat'],
    ['.good, .covers a', '.taped'],
    ['.obj', ':scope > img, .photo'],
  ];
  const PEELS = '.deco, .sticker, .stuck-layer img:not(.poof-bit), .stuck-on';
  const lifted = (u) => ({
    translate: `0 ${(-8 * u).toFixed(1)}px`,
    filter: `drop-shadow(0 ${(6 + 10 * u).toFixed(1)}px ${(6 + 6 * u).toFixed(1)}px rgb(0 0 0 / ${(.32 * Math.min(u, 1)).toFixed(3)}))`,
  });
  // each piece's own peel, picked the first time it's pointed at and kept: the corner it hinges on (10% in from it), how
  // far it tips back (10-24deg) and sideways (0-10deg), which way and how far it turns (3-10deg), how high it lifts
  // (3-9px) and how far it overshoots (6-20%). The shadow falls straight down, like every shadow on the site.
  const peels = new WeakMap();
  const peelOf = (el) => {
    if (!peels.has(el)) {
      const sx = Math.random() < .5 ? -1 : 1, sy = Math.random() < .5 ? -1 : 1;
      peels.set(el, { sx, sy, tip: pick(10, 24), side: pick(0, 10), turn: pick(3, 10) * (Math.random() < .5 ? -1 : 1), lift: pick(3, 9), over: pick(1.06, 1.2), slow: Math.random() < .5 });
    }
    return peels.get(el);
  };
  // as a turn about the hinge corner: moved there, turned, moved back. The in-between poses get the collage's jitter
  const peeled = (el) => {
    const k = peelOf(el);
    const ox = k.sx * .4 * el.offsetWidth, oy = k.sy * .4 * el.offsetHeight;
    return (u) => {
      const j = u > 0 && u < 1 ? 1 : 0;
      return {
        transform: `translate(${ox}px, ${oy}px) perspective(500px) rotateX(${(k.sy * k.tip * u + j * jitter(.4)).toFixed(1)}deg) rotateY(${(k.sx * k.side * u).toFixed(1)}deg) rotateZ(${(k.turn * u + j * jitter(.4)).toFixed(1)}deg) translate(${-ox}px, ${-oy}px) translate(${(j * jitter(1.5)).toFixed(1)}px, ${(-k.lift * u + j * jitter(1.5)).toFixed(1)}px)`,
        filter: `drop-shadow(0 ${(6 + 8 * u).toFixed(1)}px ${(6 + 6 * u).toFixed(1)}px rgb(0 0 0 / ${(.3 * Math.min(u, 1)).toFixed(3)}))`,
      };
    };
  };
  // its own rise too: three or four poses, up to its own overshoot
  const riseOf = (el) => { const { over, slow } = peelOf(el); return slow ? [.35, .75, over, 1] : [.5, over, 1]; };
  const running = new WeakMap();
  const pose = (el, seq, at, hold) => {
    running.get(el)?.cancel();
    const anim = el.animate(seq.map((u) => ({ ...at(u), easing: 'steps(1, end)' })), { duration: (seq.length - 1) * POSE, fill: hold ? 'forwards' : 'none', composite: 'add' });
    running.set(el, anim);
  };
  const up = new WeakSet();
  const go = (target, parts, at, rise) => {
    if (rise === up.has(target)) return;
    rise ? up.add(target) : up.delete(target);
    for (const el of parts) pose(el, rise ? (at === peeled ? riseOf(el) : RISE) : FALL, at(el), rise);
  };
  const watch = (selector, partsOf, at) => {
    const set = (rise) => (e) => {
      if (e.pointerType === 'touch' || 'still' in document.documentElement.dataset) return;
      const target = e.target.closest?.(selector);
      if (!target || target.contains(e.relatedTarget)) return;
      if (e.type.startsWith('focus') && rise && !e.target.matches(':focus-visible')) return;
      go(target, partsOf(target), at, rise);
    };
    document.addEventListener('pointerover', set(true));
    document.addEventListener('pointerout', set(false));
    document.addEventListener('focusin', set(true));
    document.addEventListener('focusout', set(false));
  };
  for (const [selector, parts] of LIFTS) watch(selector, (t) => t.querySelectorAll(parts), () => lifted);
  watch(PEELS, (t) => [t], peeled);
  // a click pokes or peels a piece off with its own move: the hover's pose lets go first
  document.addEventListener('pointerdown', (e) => {
    const target = e.target.closest?.(PEELS);
    if (target) { running.get(target)?.cancel(); up.delete(target); }
  }, true);
}
})();

// [data-oracle]: tap the deck and it fans out, one card rises, the rest fold back, and the picked card tumbles end over
// end to its place, skids and knocks the last one off the table (Joe's E1 of the oracle mockups, 2026-12-16: "I like the
// fan and pick, but I also like the flipping motion from the delt over the top"). It turns up a piece of her art and a
// line from her syllabus, each at random (never the same piece or line twice running). Faces come from the section's
// templates. The first card lies face down and turns over once all of it is on screen (S1: "when you scroll down ... you
// can see the card flipping over").
const oracleBox = document.querySelector('[data-oracle]');
if (oracleBox) {
  const table = oracleBox.querySelector('.table');
  const deck = oracleBox.querySelector('.deck');
  const spot = oracleBox.querySelector('.spot');
  const again = oracleBox.querySelector('.again');
  const art = [...oracleBox.querySelector('[data-art]').content.children];
  const quotes = [...oracleBox.querySelector('[data-quotes]').content.children];
  const ease = (t) => 1 - (1 - t) ** 3;
  const poses = (n, pose) => Array.from({ length: n + 1 }, (_, i) => ({ ...pose(i / n, i), easing: 'steps(1, end)' }));
  const play = (el, n, pose, delay = 0) => el.animate(poses(n, pose), { duration: n * POSE, delay, fill: 'forwards' }).finished;
  const settle = (...els) => els.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
  let lastArt = -1, lastQuote = -1, busy = false;
  const another = (n, last) => { let i; do { i = Math.floor(Math.random() * n); } while (n > 1 && i === last); return i; };
  // a card is its back and its face on the two sides of one leaf (.turn), which turns over end to end
  const makeCard = () => {
    lastArt = another(art.length, lastArt);
    lastQuote = another(quotes.length, lastQuote);
    const card = document.createElement('div');
    card.className = 'drawn';
    const turn = document.createElement('div');
    turn.className = 'turn';
    const back = document.createElement('span');
    back.className = 'oback';
    const face = document.createElement('figure');
    face.className = 'oface';
    face.append(art[lastArt].cloneNode(true), quotes[lastQuote].cloneNode(true));
    turn.append(back, face);
    card.append(turn);
    return card;
  };
  const decoded = (card) => card.querySelector('img').decode().catch(() => {}); // a slow or failed image still turns over
  const faceUp = (card) => { card.classList.add('up'); card.classList.remove('lifted'); settle(card, card.querySelector('.turn')); };

  // the first card: face down until all of it is on screen (as much as fits on a short one), then turned over in place:
  // lifted in the desk light, over end to end with a little overshoot, set down with a squash
  const first = makeCard();
  first.querySelector('img').loading = 'lazy';
  spot.append(first);
  spot.setAttribute('aria-live', 'polite'); // the first card is part of the page; the draws after it are announced
  let arrival;
  if (still) first.classList.add('up');
  else {
    arrival = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      arrival.disconnect();
      await decoded(first);
      if (!first.isConnected) return;
      first.classList.add('lifted');
      await play(first.querySelector('.turn'), 8, (t) => {
        const up = Math.sin(Math.PI * t);
        return { transform: `translateZ(${(26 * up).toFixed(1)}px) rotateX(${Math.min(180 * back(t), 196).toFixed(1)}deg) scale(${(1 + .05 * up).toFixed(3)})` };
      });
      faceUp(first);
      await play(first, 2, (t, i) => ({ transform: i === 1 ? 'scale(1.03, .97)' : 'none' }));
      settle(first);
    }, { threshold: Math.min(.95, innerHeight * .8 / spot.getBoundingClientRect().height) });
    arrival.observe(spot);
  }

  const draw = async () => {
    if (busy) return;
    busy = true;
    arrival?.disconnect();
    track('Oracle Draw');
    const old = spot.querySelector('.drawn');
    const card = makeCard();
    card.style.visibility = 'hidden';
    spot.append(card);
    const ready = decoded(card);
    if (still) {
      await ready;
      old?.remove();
      card.classList.add('up');
      card.style.visibility = '';
    } else {
      // the fan: seven backs from the deck's place, opened 6deg apart round a point under it, all in layout px
      // (offsetLeft and friends, so the home page's zoom on big screens doesn't stretch the moves)
      const N = 7, chosen = 1 + Math.floor(Math.random() * (N - 2)), angle = (k) => (k - (N - 1) / 2) * 6;
      const fan = Array.from({ length: N }, () => {
        const f = document.createElement('div');
        f.className = 'fan';
        f.append(Object.assign(document.createElement('span'), { className: 'oback' }));
        f.style.cssText = `left:${deck.offsetLeft}px;top:${deck.offsetTop}px`;
        table.append(f);
        return f;
      });
      await Promise.all(fan.map((f, k) => play(f, 5, (t) => ({ transform: `rotate(${(angle(k) * back(t)).toFixed(2)}deg)` }))));
      await ready;
      // one rises, then the rest fold back into the deck while it flies
      const picked = fan[chosen], a0 = angle(chosen), RISE = 34;
      await play(picked, 3, (t) => ({ transform: `rotate(${a0}deg) translateY(${(-RISE * back(t)).toFixed(1)}px)` }));
      const fold = Promise.all(fan.filter((f) => f !== picked).map((f) => play(f, 4, (t) => ({ transform: `rotate(${(angle(fan.indexOf(f)) * (1 - ease(t))).toFixed(2)}deg)` })).then(() => f.remove())));
      // where the picked card's middle is: turned a0 round its pivot (20% of its height under it), then risen
      const w = picked.offsetWidth, h = picked.offsetHeight, reach = .7 * h + RISE, rad = a0 * Math.PI / 180;
      const dx = deck.offsetLeft + w / 2 + reach * Math.sin(rad) - (spot.offsetLeft + spot.offsetWidth / 2);
      const dy = deck.offsetTop + 1.2 * h - reach * Math.cos(rad) - (spot.offsetTop + spot.offsetHeight / 2);
      const sx = w / spot.offsetWidth, sy = h / spot.offsetHeight, spin = either() * pick(10, 18), n = 8;
      picked.remove();
      card.style.visibility = '';
      card.classList.add('lifted');
      const fly = play(card, n, (t) => {
        const e = ease(t), arc = 60 * Math.sin(Math.PI * t);
        return { transform: `translate(${(dx * (1 - e)).toFixed(1)}px, ${(dy * (1 - e) - arc).toFixed(1)}px) rotate(${((a0 + spin * Math.sin(Math.PI * t)) * (1 - e)).toFixed(2)}deg) scale(${(sx + (1 - sx) * e).toFixed(3)}, ${(sy + (1 - sy) * e).toFixed(3)})` };
      });
      const tumble = play(card.querySelector('.turn'), n, (t) => ({ transform: `rotateX(${(180 * t).toFixed(1)}deg)` }));
      // the old card is knocked off the table as the new one lands, speeding up as it goes
      const knocked = old && play(old, 5, (t) => ({ transform: `translate(${(160 * t * t).toFixed(1)}px, ${(30 * t).toFixed(1)}px) rotate(${(24 * t).toFixed(1)}deg)`, opacity: 1 - t * t }), (n - 1) * POSE).then(() => old.remove());
      await Promise.all([fly, tumble, fold]);
      faceUp(card);
      // it skids a little and stops
      await play(card, 3, (t, i) => ({ transform: i === 3 ? 'none' : `translateX(${[-10, 5, -2][i]}px) rotate(${[2, -1, .5][i]}deg)` }));
      settle(card);
      await knocked;
    }
    deck.querySelector('.b1').hidden = true;
    again.classList.remove('unseen');
    busy = false;
  };
  deck.addEventListener('click', draw);
  again.addEventListener('click', draw);
}

});

// "Hold still" in the footer: kept in this browser, and the page reloads where it is so everything set up to move
// (the collage, the stamped titles, the page changes) starts again settled. Hidden where the operating system already
// asks for reduced motion, and without storage, since it couldn't be kept.
const hold = document.querySelector('[data-hold]');
if (hold && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  try {
    localStorage.getItem('pearl-still');
    hold.setAttribute('aria-pressed', String('still' in document.documentElement.dataset));
    hold.hidden = false;
    hold.addEventListener('click', () => {
      if (hold.getAttribute('aria-pressed') === 'true') localStorage.removeItem('pearl-still');
      else localStorage.setItem('pearl-still', '1');
      location.reload();
    });
  } catch (err) { console.warn('hold still not kept:', err); }
}

// "copy" beside her email: copies it and stamps a postmark on the button, the day and her town in it
for (const btn of document.querySelectorAll('[data-copy]')) {
  if (!navigator.clipboard) continue;
  const said = btn.parentElement.querySelector('.sr-only');
  btn.hidden = false;
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
    } catch (err) {
      console.warn('email not copied:', err);
      btn.classList.remove('stamped');
      said.textContent = 'not copied: select the address to copy it';
      return;
    }
    btn.parentElement.querySelector('.pm-day').textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' }).toLowerCase();
    btn.classList.remove('stamped');
    btn.getBoundingClientRect(); // a second copy stamps again
    btn.classList.add('stamped');
    said.textContent = '';
    requestAnimationFrame(() => { said.textContent = 'copied'; }); // a second copy is announced again
  });
}
