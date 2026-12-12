// The scrapbook's script: motion, which is decoration only (with reduced motion or no JS the page
// is the same page standing still), and the detail view on series pages.
// Everything below measures the page, so it waits for the first frame: by then the stylesheets apply in every
// engine (WebKit runs this deferred script before them, and measured an unstyled page), and it's still before first paint.
requestAnimationFrame(() => {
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
    root.setAttribute('data-book-live', '');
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

// [data-strip]: a product's pictures as small frames under its photo; clicking one shows it in the big frame.
// Each frame links to its picture, so without JS (or in a new tab) it still opens.
const strip = document.querySelector('[data-strip]');
const stripMain = document.querySelector('[data-strip-main] img.work');
if (strip && stripMain) {
  const frames = [...strip.querySelectorAll('a')];
  const count = document.querySelector('[data-strip-count]');
  frames.forEach((a, i) => a.addEventListener('click', (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return; // let new-tab clicks through
    ev.preventDefault();
    const thumb = a.querySelector('img');
    // the frame's own size first, so the big frame takes the new picture's shape before it loads
    stripMain.setAttribute('width', thumb.getAttribute('width'));
    stripMain.setAttribute('height', thumb.getAttribute('height'));
    stripMain.srcset = thumb.srcset;
    stripMain.src = a.href;
    stripMain.alt = a.dataset.alt;
    frames.forEach((f) => (f === a ? f.setAttribute('aria-current', 'true') : f.removeAttribute('aria-current')));
    count.textContent = `${i + 1} of ${frames.length}`;
  }));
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
  for (const el of document.querySelectorAll('[data-asked]')) el.textContent = location.pathname;
  fetch('/sitemap.xml')
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`sitemap ${r.status}`))))
    .then((xml) => {
      const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).filter((p) => p !== '/');
      const best = paths.map((p) => [distance(asked, p), p]).sort((x, y) => x[0] - y[0])[0];
      // close enough to be a typo (/abuot -> /about): within a third of the path's length, at least 2 edits
      if (!best || best[0] > Math.max(2, best[1].length / 3)) return;
      const a = closest.querySelector('a');
      a.href = best[1];
      a.textContent = best[1].split('/').pop().replaceAll('-', ' ');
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
  // jewels stuck beside the pinned notebook pin with it, so that screen holds still while you scroll
  const stage = document.querySelector('[data-book] .stage');
  const pinLayer = stage && makeLayer(stage);
  const layerAt = (y) => {
    if (!pinLayer || getComputedStyle(pinLayer).display === 'none') return pageLayer;
    const r = stage.getBoundingClientRect();
    return y >= r.top && y <= r.bottom ? pinLayer : pageLayer;
  };
  // paper a jewel can stick to: a notebook page (front or back of a leaf, or the left page) or a spread's page
  const PAPER = '[data-book] .face, [data-book] .half.left, .spread .page';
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
  const saved = read();
  // with storage blocked (some private modes) the collage still works, it just isn't kept
  const save = () => { try { localStorage.setItem(key, JSON.stringify(saved)); } catch (err) { console.warn('stickers not kept:', err); } };
  const SIZE = 80;

  // x from the page's centre line, so a jewel stays put as the window changes width; y from the layer's top
  const stick = (s, land) => {
    const img = document.createElement('img');
    // the sheet's own copies, at a sticker's size
    const from = sheets[0].querySelector(`[data-name="${s.name}"] img`);
    img.srcset = from.getAttribute('srcset');
    img.sizes = `${SIZE}px`;
    img.src = from.getAttribute('src');
    img.alt = '';
    // peeled off: it lifts, turns and lets go before it's gone, so a click never just blinks it out
    // (Joe: "it's supposed to do a little animation, but sometimes they just disappear"); an exit, so
    // shorter than the landing and speeding up, on twos
    img.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (img.dataset.peeling != null) return;
      img.dataset.peeling = '';
      saved.splice(saved.indexOf(s), 1);
      save();
      if (still) return img.remove();
      const turn = Math.random() < .5 ? -1 : 1;
      img.animate(Array.from({ length: 5 }, (_, i) => {
        const t = (i / 4) ** 2;
        return { transform: `translateY(${(-22 * t).toFixed(1)}px) scale(${(1 + .18 * t).toFixed(3)}) rotate(${(turn * 18 * t).toFixed(2)}deg)`, opacity: (1 - t).toFixed(2), easing: 'steps(1, end)' };
      }), { duration: 320, composite: 'add', fill: 'forwards' }).finished.then(() => img.remove());
    });
    if (s.on != null) {
      // on a page: kept as a share of the page's size, so it stays on the same spot of the paper
      const paper = papers[s.on];
      if (!paper) { console.warn('sticker page gone, dropping it:', s); saved.splice(saved.indexOf(s), 1); save(); return; }
      img.className = 'stuck-on';
      img.style.cssText = `left:${s.x}%;top:${s.y}%;rotate:${s.r}deg`;
      paper.append(img);
    } else {
      img.style.cssText = `left:calc(50% + ${s.x}px);top:${s.y}px;rotate:${s.r}deg`;
      // a jewel pinned with the notebook goes back beside it, or onto the table where the notebook isn't pinned
      (s.pin && pinLayer && getComputedStyle(pinLayer).display !== 'none' ? pinLayer : pageLayer).append(img);
    }
    // pressed onto the table: lands a little big and turned, then down with a small overshoot, on twos
    if (land && !still) img.animate(Array.from({ length: 7 }, (_, i) => {
      const t = i / 6, e = 1 + 2.45 * (t - 1) ** 3 + 1.45 * (t - 1) ** 2;
      return { transform: `scale(${(1.25 - .25 * e).toFixed(3)}) rotate(${(-6 * (1 - e)).toFixed(2)}deg)`, opacity: i ? 1 : 0, easing: 'steps(1, end)' };
    }), { duration: 500, composite: 'add' });
  };
  const place = (name, clientX, clientY, onto) => {
    const paper = onto?.closest(PAPER);
    if (paper) {
      const box = paper.getBoundingClientRect();
      // the whole jewel stays on the paper
      const share = (v, size) => Math.round(Math.min(Math.max(v - SIZE / 2, 0), size - SIZE) / size * 1000) / 10;
      const s = { name, on: papers.indexOf(paper), x: share(clientX - box.left, box.width), y: share(clientY - box.top, box.height), r: Math.round(Math.random() * 40 - 20) };
      stick(s, true);
      saved.push(s);
      return save();
    }
    const layer = layerAt(clientY);
    const box = layer.getBoundingClientRect();
    const s = { name, x: Math.round(clientX - (box.left + box.width / 2) - SIZE / 2), y: Math.round(clientY - box.top - SIZE / 2), r: Math.round(Math.random() * 40 - 20), pin: layer === pinLayer };
    stick(s, true);
    saved.push(s);
    save();
  };
  const placeInMargin = (name) => {
    const page = document.querySelector('main').getBoundingClientRect();
    // a spot no decoration lies over (the notebook's pinned collage sits above this layer), so the jewel is
    // seen landing and a click can peel it off; after 12 covered tries, the last one. Sampled across the
    // jewel, since one isn't square and its middle isn't the spot it's placed at.
    const clear = (x, y) => [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => !document.elementFromPoint(x + i * SIZE / 3, y + j * SIZE / 3)?.closest('.deco')));
    for (let tries = 12; ; tries--) {
      const left = Math.random() < .5;
      const room = left ? page.left : innerWidth - page.right;
      const across = Math.max(10, room - SIZE - 10) * Math.random();
      const x = left ? Math.max(SIZE / 2, page.left - across - SIZE / 2) : Math.min(innerWidth - SIZE / 2, page.right + across + SIZE / 2);
      const y = innerHeight * (.15 + Math.random() * .7);
      if (tries === 1 || clear(x, y)) return place(name, x, y);
    }
  };
  saved.forEach((s) => stick(s, false));

  let dragged = false;
  for (const sheet of sheets) {
    sheet.addEventListener('pointerdown', (ev) => {
      const button = ev.target.closest('button[data-name]');
      if (!button || ev.button) return;
      const name = button.dataset.name;
      dragged = false;
      const from = [ev.clientX, ev.clientY];
      let ghost = null;
      const move = (e) => {
        if (!ghost && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 6) return;
        if (!ghost) {
          dragged = true;
          ghost = button.querySelector('img').cloneNode();
          ghost.className = 'sticker-ghost';
          document.body.append(ghost);
        }
        ghost.style.translate = `${e.clientX - SIZE / 2}px ${e.clientY - SIZE / 2}px`;
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', (e) => {
        removeEventListener('pointermove', move);
        if (!ghost) return;
        ghost.remove();
        const onto = document.elementFromPoint(e.clientX, e.clientY);
        if (!sheet.contains(onto)) place(name, e.clientX, e.clientY, onto);
      }, { once: true });
    });
    // a long press on a tablet drags the jewel, not the browser's save-image menu
    sheet.addEventListener('contextmenu', (ev) => ev.preventDefault());
    // a click, a tap, Enter or Space, a screen reader: no drag, so it goes in the margin of what's on screen
    sheet.addEventListener('click', (ev) => {
      const button = ev.target.closest('button[data-name]');
      if (button && !dragged) placeInMargin(button.dataset.name);
      dragged = false;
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
    const r = sheet.getBoundingClientRect();
    for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) {
      const x = r.left + r.width * (i + .5) / 7, y = r.top + r.height * (j + .5) / 4;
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
const FPS = 12;
const jitter = (amount) => (Math.random() * 2 - 1) * amount;
const back = (t, c = 1.45) => 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
const out = (t) => 1 - (1 - t) ** 3;
const accel = (t) => t ** 3; // exits speed up as they go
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
const gestures = {
  sway: (el) => play(el, 1.1, (t) => ({ r: 8 * Math.sin(t * Math.PI * 3) * (1 - t) })),
  lift: (el) => play(el, 1, (t) => { const u = t < .45 ? out(t / .45) : 1 - back((t - .45) / .55); return { y: -5 * u, r: -5 * u, sx: 1 + .03 * u, sy: 1 + .03 * u }; }),
  turn: (el) => {
    const d = (Math.random() < .5 ? -1 : 1) * (20 + Math.random() * 25);
    return play(el, .6, (t) => ({ r: d * back(t) }), () => commitTurn(el, d));
  },
  press: (el) => play(el, .9, (t) => { const u = t < .4 ? out(t / .4) : 1 - back((t - .4) / .6); return { y: -6 * u, r: -2 * u, sx: 1 + .05 * u, sy: 1 + .05 * u }; }),
  snip: (el) => play(el, .7, (t) => ({ r: [0, -7, 4, -7, 4, 0][Math.min(5, Math.floor(t * 6))] })),
  // a hop, then a squash that keeps its volume
  hop: (el) => play(el, .75, (t) => {
    if (t < .55) return { y: -14 * Math.sin((t / .55) * Math.PI) };
    const u = Math.sin(((t - .55) / .45) * Math.PI);
    return { sx: 1 + .07 * u, sy: 1 - .1 * u };
  }),
};
const gesture = (el) => gestures[kindOf(el)](el);

if (!still && 'IntersectionObserver' in window) {
  // ---- Paste-up: each margin piece waits off its mark, then slides in from its screen edge and snaps
  // down, top to bottom, one at a time at uneven gaps. The ones on screen at load come in right after it.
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
    const fromLeft = el.classList.contains('l');
    const dist = 120 + Math.random() * 60;
    const turn = (fromLeft ? -1 : 1) * (10 + Math.random() * 10);
    play(el, .42 + dist / 1200, (t) => {
      const e = back(t);
      return { x: (fromLeft ? -dist : dist) * (1 - e), y: 18 * (1 - out(t)), r: turn * (1 - e) };
    }, pump);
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

  // ---- A visiting hand (Joe, 2026-12-11: "I like a visiting hand", "Let's try like 10 seconds"). Soon after load,
  // then about every 10 s, a hand reaches in from the left or right edge of the screen, never mid-page, picks up a
  // loose piece within its reach (a margin piece, or a jewel on the home desk), sets it down a little way off and
  // leaves. It moves in that piece's own layer: behind the pages in the margin, under the link labels on the desk,
  // so it never covers her words or work. From the right it is the left one mirrored, never upside down.
  // The frames are a stand-in, cut out of a free Pexels clip (video 4276286), until Pearl films her own hands.
  const layersWithLoosePieces = [document.querySelector('.scatter:not(.pinned)'), document.querySelector('.desk')].filter(Boolean);
  if (layersWithLoosePieces.length) {
    // per frame, the pinch between her fingers in frame pixels; `reach` is how far back along the arm the
    // frame's cut edge is (the hand stays that close to the screen edge, so the cut never shows)
    const HAND = { width: 485, reach: 297, tips: [[191, 114], [200, 86], [208, 81], [207, 67], [205, 55], [205, 52], [199, 37], [199, 36], [199, 35], [198, 33], [208, 64], [210, 94]] };
    const GRIP = 6, RELEASE = 9, STEP = 1000 / FPS;
    // the pages (.wrap, 1240px) leave her at least 80px of margin a side; narrower, only a sliver of her would show
    // past the page's edge, a blot rather than a hand, so phones and small laptops don't get her (or load her frames)
    const wide = matchMedia('(min-width: 1400px)');
    const srcs = HAND.tips.map((_, i) => `/kit/hand/hand-${String(i).padStart(2, '0')}.webp`);
    // one hand per layer, made on its first visit there
    const hands = new Map();
    const handIn = (layer) => {
      if (!hands.has(layer)) {
        const el = document.createElement('div');
        el.className = 'hand';
        const frame = Object.assign(document.createElement('img'), { alt: '' });
        const pinch = document.createElement('i');
        el.append(frame, pinch);
        layer.append(el);
        hands.set(layer, { el, frame, pinch });
      }
      return hands.get(layer);
    };
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const show = (h, i) => {
      const [gx, gy] = HAND.tips[GRIP], [tx, ty] = HAND.tips[i];
      h.frame.src = srcs[i];
      h.frame.style.cssText = `width:${HAND.width}px;left:${-gx}px;top:${-gy}px`;
      h.pinch.style.cssText = `left:${tx - gx}px;top:${ty - gy}px`;
    };
    // a pose: her pinch at x,y in the layer, turned r, at size k; m = -1 mirrors her for the right edge. In the
    // frames her arm runs down-left from her fingers, so 45deg points it straight at the left edge.
    const at = (p) => `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${(p.m * p.k).toFixed(3)}, ${p.k.toFixed(3)}) rotate(${p.r.toFixed(2)}deg)`;
    const offstage = (p) => {
      const d = (HAND.reach + 140) * p.k, a = (p.r + 135) * Math.PI / 180;
      return { ...p, x: p.x + p.m * d * Math.cos(a), y: p.y + d * Math.sin(a) };
    };
    // a carried piece follows her pinch: the offset it had, plus how far the pinch has gone since she took it
    let held = null;
    const follow = (h) => {
      if (!held) return;
      const r = h.pinch.getBoundingClientRect();
      held.el.style.transform = `translate(${(held.x + r.left - held.from.x).toFixed(1)}px, ${(held.y + r.top - held.from.y).toFixed(1)}px)`; // rounded: offsetOf can't read 5e-14
    };
    // poses on twos, a little jitter on the in-betweens, with frames shown alongside if given
    const go = async (h, from, to, steps, ease, frames) => {
      for (let i = 1; i <= steps; i++) {
        const e = ease(i / steps), j = i < steps;
        if (frames) show(h, frames[Math.min(frames.length - 1, i - 1)]);
        h.el.style.transform = at({ x: lerp(from.x, to.x, e) + (j ? jitter(1.5) : 0), y: lerp(from.y, to.y, e) + (j ? jitter(1.5) : 0), r: lerp(from.r, to.r, e) + (j ? jitter(.4) : 0), m: to.m, k: to.k });
        follow(h);
        await wait(STEP);
      }
    };
    const playFrames = async (h, frames) => { for (const i of frames) { show(h, i); follow(h); await wait(STEP); } };
    const centreOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const offsetOf = (el) => (el.style.transform.match(/-?[\d.]+/g) || [0, 0]).map(Number);
    const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    // the loose pieces of a layer: the margin's pieces (moved whole), the desk's jewels
    const looseIn = (layer) => [...layer.querySelectorAll(layer.matches('.desk') ? ':scope > .deco' : ':scope > .piece')];
    // what would hide a piece set down there, or what it must never land on: in the margin, the desk and the
    // notebook (where the margin steps aside so that screen holds still); on the desk, its links and typewriter
    const coversIn = (layer) => [...(layer.matches('.desk') ? layer.querySelectorAll('.obj, .machine') : document.querySelectorAll('.desk, [data-book]'))]
      .map((el) => el.getBoundingClientRect());
    // on the desk she passes under the prints and labels, so she only goes where her arm is clear of them, or she'd
    // show as a few fingertips ("I can barely see it", Joe, 2026-12-11)
    const inTheWayOnDesk = () => [...document.querySelectorAll('.desk .obj.print, .desk .slip')].map((el) => el.getBoundingClientRect());

    // Her arm comes in straight from the side or on a slant from the nearer top or bottom corner, TILT off straight
    // across ("I want to see it in the corners", "I also kind of want it on the sides", Joe). All that shows of her is
    // her arm from her fingers to the screen edge, so she is sized to where she works, her fingers about 85% of her
    // arm's length in, never under half size: in a narrow margin a smaller whole hand, not fingertips ("it looks like
    // a mistake", Joe). She works at least MIN_IN from the edge, and her wrist's cut stays off screen however she
    // comes in (ACROSS is the slant's, the shortest way across).
    const TILT = 30, ACROSS = Math.cos(TILT * Math.PI / 180), MIN_IN = 70;
    const fromEdge = (x) => Math.min(x, innerWidth - x);
    const sizeFor = (x) => Math.min(1, Math.max(.5, fromEdge(x) / (.85 * ACROSS * HAND.reach)));
    const inReach = (x, k) => fromEdge(x) >= MIN_IN && fromEdge(x) <= ACROSS * k * HAND.reach - 10;
    // the red strip beside the pages, out to the screen edge: her pages are .wrap's content box
    const gutter = () => {
      const wrap = document.querySelector('.wrap');
      return wrap ? wrap.getBoundingClientRect().left + parseFloat(getComputedStyle(wrap).paddingLeft) : innerWidth / 2;
    };
    // her size for a piece: in the margin as big as the strip lets her be, so not a toy hand beside a big gem
    // ("I can barely see it", Joe); on the desk, for where the piece lies
    const sizeForPiece = (el) => sizeFor(el.closest('.desk') ? centreOf(el).x : Math.max(fromEdge(centreOf(el).x), gutter() * .9));
    // her arm from p out to the screen edge, as boxes a hand's width across, clear of everything in the way
    const armClear = (p, tilt, k, inTheWay) => {
      const a = tilt * Math.PI / 180, sx = p.x < innerWidth / 2 ? -1 : 1, len = fromEdge(p.x) / Math.cos(a), w = 45 * k;
      return Array.from({ length: Math.ceil(len / w) + 1 }, (_, i) => Math.min(i * w, len)).every((t) => {
        const x = p.x + sx * t * Math.cos(a), y = p.y - t * Math.sin(a);
        return inTheWay.every((r) => !overlaps({ left: x - w, right: x + w, top: y - w, bottom: y + w }, r));
      });
    };
    // somewhere new 90-200px off in any direction, in her reach, clear of the other pieces and of anything that would
    // hide it or that it mustn't land on (a desk jewel stays on the desk; the margin runs the page's whole length)
    const freeSpotFor = (el, k, tilt, deskWay) => {
      const layer = el.parentElement, onDesk = layer.matches('.desk');
      const box = el.getBoundingClientRect(), c = centreOf(el);
      const others = looseIn(layer).filter((p) => p !== el && p.checkVisibility({ visibilityProperty: true })).map(centreOf);
      const covers = coversIn(layer), g = gutter(); // in the margin, set down all in the red strip, not half under a page
      const bounds = onDesk ? layer.getBoundingClientRect() : { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity };
      return Array.from({ length: 24 }, () => {
        const a = Math.random() * 2 * Math.PI, d = 90 + Math.random() * 110;
        return { x: c.x + d * Math.cos(a), y: c.y + d * Math.sin(a) };
      }).find((p) => {
        const ring = { left: p.x - box.width / 2 - 16, right: p.x + box.width / 2 + 16, top: p.y - box.height / 2 - 16, bottom: p.y + box.height / 2 + 16 };
        return inReach(p.x, k) && (p.x < innerWidth / 2) === (c.x < innerWidth / 2) && p.y > 80 && p.y < innerHeight - 80
          && others.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > 100) && covers.every((r) => !overlaps(ring, r))
          && ring.left > bounds.left && ring.right < bounds.right && ring.top > bounds.top && ring.bottom < bounds.bottom && (onDesk ? armClear(p, tilt, k, deskWay) : ring.right < g || ring.left > innerWidth - g);
      });
    };
    // she moves something different each time, the piece she moved longest ago (or never) first ("it keeps
    // readjusting the same one", "shuffling the same jewel over and over", Joe)
    const movedAt = new WeakMap();
    let lastMoved = null;

    const visit = async () => {
      if (!wide.matches) return false;
      // a piece that has pasted in, isn't stepped aside or mid-move, sits on screen in her band and has somewhere to go
      const deskWay = inTheWayOnDesk();
      const choices = layersWithLoosePieces.flatMap(looseIn).filter((el) => {
        if (el === lastMoved || el.matches('.wait') || !el.checkVisibility({ visibilityProperty: true }) || el.getAnimations().length || el.matches('[data-moving]') || el.querySelector('[data-moving]')) return false;
        // one by the very edge too, as she'll carry it in to where all her hand shows; pieces further in come first
        const c = centreOf(el), k = sizeForPiece(el);
        return fromEdge(c.x) >= 25 && fromEdge(c.x) <= ACROSS * k * HAND.reach - 10 && c.y > 30 && c.y < innerHeight - 30;
      }).map((el) => ({ el, rank: (movedAt.get(el) ?? 0) + (fromEdge(centreOf(el).x) >= MIN_IN ? 0 : 500) + Math.random() })).sort((a, b) => a.rank - b.rank).map((o) => o.el);
      // half the time straight in from the side, else on a slant from the nearer corner (+ up, - down)
      let el, spot, k, tilt;
      for (el of choices) {
        const c = centreOf(el);
        k = sizeForPiece(el);
        tilt = Math.random() < .5 ? 0 : c.y < innerHeight / 2 ? TILT : -TILT;
        if (el.closest('.desk') && !armClear(c, tilt, k, deskWay)) continue;
        if ((spot = freeSpotFor(el, k, tilt, deskWay))) break;
      }
      if (!spot) return false;
      lastMoved = el;
      movedAt.set(el, performance.now());
      const layer = el.parentElement, h = handIn(layer);
      const flag = el.querySelector('.deco') ?? el; // what the edge gestures check before moving a piece
      const c = centreOf(el), m = c.x < innerWidth / 2 ? 1 : -1;
      const origin = layer.getBoundingClientRect();
      // 45deg points her arm straight at the edge; more turns it up toward the top corner, less down toward the bottom
      const grab = { x: c.x - origin.left, y: c.y - origin.top, r: 45 + tilt + jitter(5), m, k };
      const set = { x: spot.x - origin.left, y: spot.y - origin.top, r: grab.r + jitter(3), m, k };
      flag.dataset.moving = 'hand';
      try {
        show(h, 0);
        h.el.style.transform = at(offstage(grab));
        h.el.style.visibility = 'visible';
        await go(h, offstage(grab), grab, 4, out);
        await playFrames(h, [1, 2, 3, 4, 5, GRIP]);
        const [x, y] = offsetOf(el), p = h.pinch.getBoundingClientRect();
        held = { el, x, y, from: { x: p.left, y: p.top } };
        // carry it, her fingers shifting through the holding frames
        await go(h, grab, set, 10, out, [7, 8, 7, 6, 7, 8, RELEASE, 8, 7, RELEASE]);
        held = null;
        play(flag, .5, (t) => { const k = 1.1 - .1 * back(t); return { sx: k, sy: k }; });
        await playFrames(h, [10, 11]);
        await go(h, set, offstage(set), 4, accel);
      } finally {
        held = null;
        h.el.style.visibility = '';
        if (flag.dataset.moving === 'hand') delete flag.dataset.moving;
      }
      return true;
    };
    // she comes 2-3.5 s after her frames load, then every 8-12 s, while the tab is in view and 3 aren't already moving;
    // with 3 already moving or nothing in her reach she looks again in a second, not after a whole wait
    const visits = (delay) => setTimeout(() => {
      (document.hidden || movingCount() >= MAX_MOVING ? Promise.resolve(false) : visit())
        .then((came) => visits(came ? 8000 + Math.random() * 4000 : 1000), (error) => { visits(8000); throw error; });
    }, delay);
    if (wide.matches) Promise.all(srcs.map((src) => Object.assign(new Image(), { src }).decode())).then(() => visits(2000 + Math.random() * 1500));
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
    if (next < keys.length) setTimeout(type, keys[next].time - now);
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
      e.target.animate(Array.from({ length: 7 }, (_, i) => {
        const p = back(i / 6);
        return { transform: `scale(${(1.18 - .18 * p).toFixed(3)}) rotate(${(-6 * (1 - p)).toFixed(2)}deg)`, opacity: i ? 1 : 0, easing: 'steps(1, end)' };
      }), { duration: 500, composite: 'add' });
    }, 120);
  }), { rootMargin: '0px 0px -10% 0px' });
  setTimeout(() => titles.forEach((el) => stamp.observe(el)), 200);
}
})();

// [data-oracle]: tap the deck and a card slides out and turns over to a piece of her art and a line from her
// syllabus, each at random (never the same piece or line twice running). Faces come from the section's templates.
const oracleBox = document.querySelector('[data-oracle]');
if (oracleBox) {
  const deck = oracleBox.querySelector('.deck');
  const spot = oracleBox.querySelector('.spot');
  const again = oracleBox.querySelector('.again');
  const art = [...oracleBox.querySelector('[data-art]').content.children];
  const quotes = [...oracleBox.querySelector('[data-quotes]').content.children];
  const snap = (t) => 1 + 2.45 * (t - 1) ** 3 + 1.45 * (t - 1) ** 2;
  const onTwos = (frames) => frames.map((f) => ({ ...f, easing: 'steps(1, end)' }));
  let lastArt = -1, lastQuote = -1, busy = false;
  const pick = (n, last) => { let i; do { i = Math.floor(Math.random() * n); } while (n > 1 && i === last); return i; };
  const draw = async () => {
    if (busy) return;
    busy = true;
    lastArt = pick(art.length, lastArt);
    lastQuote = pick(quotes.length, lastQuote);
    const card = document.createElement('div');
    card.className = 'drawn';
    const back = document.createElement('span');
    back.className = 'oback';
    const face = document.createElement('figure');
    face.className = 'oface';
    face.style.visibility = 'hidden'; // takes its full height now, so turning it over moves nothing below
    face.append(art[lastArt].cloneNode(true), quotes[lastQuote].cloneNode(true));
    card.append(back, face);
    spot.replaceChildren(card);
    await face.querySelector('img').decode().catch(() => {}); // a slow or failed image still turns over
    const reveal = () => { back.hidden = true; face.style.visibility = ''; };
    if (still) reveal();
    else {
      // slides off the deck to its place at 12 poses a second, settling with a small overshoot
      const from = deck.getBoundingClientRect(), to = spot.getBoundingClientRect();
      const dx = from.left - to.left, dy = from.top - to.top;
      await card.animate(onTwos(Array.from({ length: 8 }, (_, i) => {
        const t = i / 7, e = snap(t);
        return { transform: `translate(${dx * (1 - e)}px, ${dy * (1 - e) - 18 * Math.sin(Math.PI * t)}px) rotate(${-6 * (1 - e)}deg)` };
      })), { duration: 580 }).finished;
      // turns over: the card narrows to its edge, then opens on its face
      const half = (a, b) => card.animate(onTwos([0, 1 / 3, 2 / 3, 1].map((t) => ({ transform: `scaleX(${a + (b - a) * t})` }))), { duration: 250, fill: 'forwards' }).finished;
      await half(1, .04);
      reveal();
      await half(.04, 1);
      card.getAnimations().forEach((a) => a.cancel());
    }
    deck.querySelector('.b1').hidden = true;
    again.classList.remove('unseen');
    busy = false;
  };
  deck.addEventListener('click', draw);
  again.addEventListener('click', draw);
}
});
