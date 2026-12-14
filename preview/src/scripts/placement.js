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
};
