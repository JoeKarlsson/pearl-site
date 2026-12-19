// The scrapbook's placement decisions as plain math, apart from the page, so they're tested on their own
// (tests/unit/placement.test.mjs) instead of only through a browser that also has to animate them. A plain script,
// loaded before scrapbook.js, so the page and Node read the same file: it only sets globalThis.placement.
globalThis.placement = {
  // How far the pinned notebook shrinks to fit the room on screen: '' when it fits as it is, the zoom as a
  // string (three decimals, as the --fit property takes it) when it must shrink, or null when shrinking would take
  // it under 85%, too small to read, so it lies flat and scrolls instead (WCAG 1.4.10).
  notebookFit(room, natural) {
    const fit = room / natural;
    if (!(fit >= 0.85)) return null;
    return fit < 1 ? fit.toFixed(3) : '';
  },

  // The home notebook turns with its scroll progress p (0-1): with `turns` turns, spread k (k pages turned) lies
  // still around p = k / (turns * 1.08), the stretch scrapbook.js leaves between turns. Where spread k lies open:
  spreadProgress(k, turns) {
    return turns > 0 ? Math.min(Math.max(k, 0) / (turns * 1.08), 1) : 0;
  },

  // A sideways swipe across the notebook turns its pages ("swipe effects for navigating the notebook in addition to
  // scrolling", Joe, 2026-12-19). Dragged `travel` px toward the next page (a finger moving left, a trackpad's
  // deltaX) from spread k, with a page `page` px wide: where the notebook lies, in spreads. A whole page's width is a
  // whole turn, one page at most; the first sliver goes straight past the stretch where the spread lies still, so
  // the page lifts as soon as the fingers move. No page that way: it stays.
  dragTurn(k, turns, travel, page) {
    const way = Math.sign(travel);
    if (!way || k + way < 0 || k + way > turns) return k;
    return k + way * (0.2 + 0.6 * Math.min(Math.abs(travel) / page, 1));
  },

  // Let go: the spread it lands on. `min` px or more turns the page; less falls back.
  dragEnd(k, turns, travel, min = 40) {
    const to = k + Math.sign(travel);
    return Math.abs(travel) >= min && to >= 0 && to <= turns ? to : k;
  },

  // A trackpad's momentum only slows. Once it has slowed to a crawl (6px a wheel event or less), a sideways delta of
  // 8px or more, over twice the one before it or the other way, is a new swipe; a swipe still speeding up, or
  // reversed mid-stroke, is the same one.
  freshSwipe(before, now) {
    if (!(Math.abs(before) <= 6 && Math.abs(now) >= 8)) return false;
    return Math.sign(now) * Math.sign(before) < 0 || Math.abs(now) > 2 * Math.abs(before);
  },

  // A spot in the margin beside the page for a jewel clicked off the sheet: a random side, somewhere across that
  // side's room, between 15% and 85% of the way down the screen, always whole on screen. `random` returns [0, 1).
  marginSpot(page, screen, size, random = Math.random) {
    const left = random() < 0.5;
    const room = left ? page.left : screen.width - page.right;
    const across = Math.max(10, room - size - 10) * random();
    const x = left ? Math.max(size / 2, page.left - across - size / 2) : Math.min(screen.width - size / 2, page.right + across + size / 2);
    const y = screen.height * (0.15 + random() * 0.7);
    return { x, y };
  },

  // Is the point (x, y) on the picture an object-fit: contain <img> shows inside its box, rather than on the empty
  // band beside or above it? `alignX` is its object-position across, 0 to 1 (centred, .5, by default). An image
  // not loaded yet (no natural size) counts as the whole box.
  insideContained(box, naturalWidth, naturalHeight, x, y, alignX = 0.5) {
    if (!(naturalWidth > 0 && naturalHeight > 0)) return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    const scale = Math.min(box.width / naturalWidth, box.height / naturalHeight);
    const w = naturalWidth * scale, h = naturalHeight * scale;
    const left = box.left + (box.width - w) * alignX, top = box.top + (box.height - h) / 2;
    return x >= left && x <= left + w && y >= top && y <= top + h;
  },

  // How to draw a board so it fills `room` px of height in a box `width` wide: the width to lay it out at and how far to
  // shrink it. `heightAt(layoutWidth)` is its laid-out height. Its height comes in steps, a column more or fewer at a
  // time, so one fit leaves the room short at the bottom and the next is too tall; the taller one is shrunk to the room's
  // height and drawn narrower (centred). Whichever fills more of its box wins. Shrinks run from `lo` to `hi`.
  fitBoard({ heightAt, width, room, lo = 0.2, hi = 3 }) {
    const shown = (s) => heightAt(width / s) * s;
    if (!(room > 0)) return { layoutWidth: width / lo, shrink: lo };
    if (shown(hi) <= room) return { layoutWidth: width / hi, shrink: hi };
    for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (shown(mid) <= room) lo = mid; else hi = mid; }
    const short = shown(lo) / room;
    const tall = shown(hi);
    return short >= room / tall ? { layoutWidth: width / lo, shrink: lo } : { layoutWidth: width / hi, shrink: (hi * room) / tall };
  },

  // The points a sticker sheet checks for her words under it: the middles of a cols x rows grid laid over it.
  samplePoints(rect, cols = 7, rows = 4) {
    const points = [];
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) points.push([rect.left + rect.width * (i + 0.5) / cols, rect.top + rect.height * (j + 0.5) / rows]);
    return points;
  },

  // The 404's suggestion: the path nearest the one asked for, by edit distance, if it's close enough to be a typo
  // or an old link (within a third of its length, at least 2 edits); null if none is.
  closestPath(asked, paths) {
    const distance = (a, b) => {
      let row = Array.from({ length: b.length + 1 }, (_, j) => j);
      for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        row = next;
      }
      return row[b.length];
    };
    const best = paths.map((p) => [distance(asked, p), p]).sort((x, y) => x[0] - y[0])[0];
    return best && best[0] <= Math.max(2, best[1].length / 3) ? best[1] : null;
  },

  // The everything page as her vision board (Joe's pick, DECISIONS.md 2026-12-15): every piece square-on in loose
  // columns, her bigger things in spots of their own, small jewels over the corners of her pictures. All positions are
  // px inside the board, `width` wide; a jewel's are inside its piece.
  //   pieces: [{ ratio: height / width, words }]; words marks a poem, blackout page or sketchbook page, which nothing covers
  //   things: [{ name, ratio }], her bigger things (typewriter, camera, rose...)
  //   kinds:  [{ names: [{ name, ratio }], share, steps }], the bows, gems and pearls at the size scale's widths (src/data/scale.ts)
  //   edge:   how far a jewel may hang past the board's sides (the sheet's padding)
  // Seeded, so a visit lays out the same board each time and the tests can count on it.
  moodBoard({ pieces, things, kinds, width, edge = 20, seed = 21, openRows = 2 }) {
    let t = seed >>> 0;
    const rand = () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
    const between = (lo, hi) => lo + rand() * (hi - lo);
    const shuffled = (list) => list.map((x) => [rand(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
    // each used once before any repeats, and never twice within about a screen (900px) of itself
    // Draws names from shuffled bags, skipping any used within `apart` px of (x, y); x is left out where it isn't
    // known yet (her things: never twice on one screen). Remembers every spot a name was used at, since callers don't go down the board in order. When the bag
    // holds only close ones, takes the farthest name.
    const bagOf = (list, apart = 900) => {
      let bag = [];
      const usedAt = new Map(list.map((x) => [x.name, []]));
      const gapTo = (item, x, y) => Math.min(Infinity, ...usedAt.get(item.name).map((u) => Math.hypot(x - u.x, y - u.y)));
      return (y, x = 0) => {
        if (!bag.length) bag = shuffled(list);
        const i = bag.findLastIndex((item) => gapTo(item, x, y) >= apart);
        const picked = i >= 0 ? bag.splice(i, 1)[0] : list.reduce((a, b) => (gapTo(b, x, y) > gapTo(a, x, y) ? b : a));
        usedAt.get(picked.name).push({ x, y });
        return picked;
      };
    };

    const phone = width < 600;
    const gap = phone ? 12 : 22;
    const cols = Math.max(2, Math.round(width / 190));
    const colW = (width - gap * (cols - 1)) / cols;
    const sky = new Array(cols).fill(0);
    const lastWasThing = new Array(cols).fill(false);
    // how many pieces each column holds; a wide piece counts in both its columns
    const stacked = new Array(cols).fill(0);
    // one of her things goes only on a column that holds its opening rows and doesn't end on another of her things
    const ready = (c) => !lastWasThing[c] && stacked[c] >= openRows;
    const lowest = (span) => {
      let best = 0, top = Infinity;
      for (let c = 0; c <= cols - span; c++) { const y = Math.max(...sky.slice(c, c + span)); if (y < top) { top = y; best = c; } }
      return [best, top];
    };
    // two columns only where both are about as full, or the shorter one is left with a hole above
    const fits = (wide) => (wide && lowest(2)[1] - lowest(1)[1] < 50 ? 2 : 1);
    const standing = bagOf(things);
    const placed = [], spots = [];
    const putThing = (thing, x, y, w) => spots.push({ name: thing.name, x, y, w, h: w * thing.ratio });

    let since = 0;
    shuffled(pieces.map((_, i) => i).filter((i) => !pieces[i].last)).forEach((i, n) => {
      // The board opens with two rows of her work (`openRows`; a small board of a dozen pieces opens with none). After that one of her things every 2-4 pieces (4-6 on a phone): a
      // count, not a coin flip, which would leave screens with none and then a pile. Never two down one column in a row,
      // and smaller than the art beside it.
      since++;
      const [least, most] = phone ? [4, 6] : [2, 4];
      if (things.length && n >= cols * openRows && since >= least && (since >= most || rand() < 0.5) && ready(lowest(1)[0])) {
        since = 0;
        const thing = standing(lowest(1)[1]);
        const pair = lowest(2)[0];
        // the wide ones (scissors, a postcard) take two columns, when both are ready for one
        const span = fits(thing.ratio < 0.7 && !phone && ready(pair) && ready(pair + 1));
        const [c, top] = lowest(span);
        const room = colW * span + gap * (span - 1);
        const w = Math.min(room * (phone ? between(0.45, 0.62) : between(0.5, 0.7)), (colW * (phone ? 0.62 : 0.8)) / thing.ratio);
        putThing(thing, c * (colW + gap) + (room - w) * (phone ? between(0.15, 0.85) : 0.5), top, w);
        for (let k = c; k < c + span; k++) { sky[k] = top + w * thing.ratio + gap; lastWasThing[k] = true; }
      }
      const p = pieces[i];
      const span = fits(cols > 2 && rand() < (p.ratio < 1 ? 0.55 : 0.12));
      const [c, top] = lowest(span);
      const w = colW * span + gap * (span - 1);
      const h = w * p.ratio;
      placed[i] = { x: c * (colW + gap), y: top, w, h };
      for (let k = c; k < c + span; k++) { sky[k] = top + h + gap; lastWasThing[k] = false; stacked[k]++; }
    });

    // a `last` piece (my work's "see all my art" card) ends the board: two columns wide, in the lower right
    pieces.forEach((p, i) => {
      if (!p.last) return;
      const span = Math.min(2, cols), c = cols - span;
      const top = Math.max(...sky.slice(c));
      const w = colW * span + gap * (span - 1);
      placed[i] = { x: c * (colW + gap), y: top, w, h: w * p.ratio };
      for (let k = c; k < cols; k++) { sky[k] = top + w * p.ratio + gap; lastWasThing[k] = false; }
    });

    // a column that ends well short of the others gets one of her things, so the board ends even
    const end = Math.max(...sky) - gap;
    sky.forEach((top, c) => {
      if (end - top < 120 || lastWasThing[c] || !things.length) return;
      const thing = standing(top);
      const w = Math.min(colW * (phone ? 0.6 : 0.85), phone ? (colW * 0.62) / thing.ratio : Infinity, (end - top) / thing.ratio);
      if (w > 60) putThing(thing, c * (colW + gap) + (colW - w) / 2, top + (end - top - w * thing.ratio) / 2, w);
    });

    // Jewels over a corner of seven in ten pictures, about a third of each over the picture, never on her words, never
    // on more than a sliver of the middle of the picture next door, never past the sheet.
    const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const middle = (p) => ({ x: p.x + p.w / 4, y: p.y + p.h / 4, w: p.w / 2, h: p.h / 2 });
    const clear = (own, box) => placed.every((p, j) => j === own || (pieces[j].words ? overlap(box, p) === 0 : overlap(box, middle(p)) <= p.w * p.h * 0.025));
    const kits = kinds.map((k) => ({ ...k, next: bagOf(k.names, 600) }));
    const jewels = [];
    placed.forEach((p, i) => {
      if (pieces[i].words || rand() > 0.7) return;
      let roll = rand();
      const kind = kits.find((k) => (roll -= k.share) < 0) ?? kits[0];
      const jewel = kind.next(p.y, p.x);
      // a step of the size scale (src/data/scale.ts) at the phone's 0.7, the biggest no wider than half the picture
      const fits = kind.steps.map((s) => s * (phone ? 0.7 : 1)).filter((s) => s <= p.w * 0.5);
      if (!fits.length) return;
      const w = fits[Math.floor(rand() * fits.length)];
      const h = w * jewel.ratio;
      const start = Math.floor(rand() * 4);
      const turn = between(-18, 18);
      for (let k = 0; k < 4; k++) {
        const corner = (start + k) % 4;
        const x = corner % 2 ? p.w - w * 0.35 : -w * 0.65;
        const y = corner > 1 ? p.h - h * 0.35 : -h * 0.65;
        const rest = { x: p.x + x, y: p.y + y, w, h };
        // nor on a jewel already down (neighbours' corners meet in the gutter), with a little air between
        const onJewel = jewels.some((o) => overlap({ x: rest.x - 8, y: rest.y - 8, w: w + 16, h: h + 16 }, o.at) > 0);
        if (rest.x < -edge + 4 || rest.x + w > width + edge - 4 || !clear(i, rest) || onJewel) continue;
        jewels.push({ piece: i, name: jewel.name, x, y, w, turn, at: rest });
        break;
      }
    });
    return { height: end, gap, cols, pieces: placed, things: spots, jewels: jewels.map(({ at, ...j }) => j) };
  },
};
