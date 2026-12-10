// Finds text that a decoration (sticker, cutout, tape, scatter piece, typewriter) sits on top of.
// Decorations ignore the pointer, so hit-testing at a point finds what's under them. Per screen,
// one pass keeps the points where the text itself is the top thing (text on a notebook page that
// hasn't turned yet is under another page, not covered by a decoration); a second pass, with
// hit-testing turned on for decorations only, reports the ones a decoration sits on.
export const DECORATION = '.deco, .sticker, .scatter, .field, img.t, img.tape, .typewriter';

export async function coveredText(page) {
  await page.addStyleTag({ content: `html.probe-decorations :is(${DECORATION}), html.probe-decorations :is(${DECORATION}) * { pointer-events: auto !important; }` });
  return page.evaluate(async (DECORATION) => {
    const found = new Map();
    const height = document.documentElement.scrollHeight;
    for (let y = 0; y < height; y += innerHeight * 0.8) {
      scrollTo(0, y);
      await new Promise(requestAnimationFrame);
      const visible = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => n.data.trim() && !n.parentElement.closest(`[aria-hidden="true"], ${DECORATION}, script, style, dialog`)
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
      });
      for (let n; (n = walker.nextNode()); ) {
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) {
          if (r.width < 4 || r.top < 0 || r.bottom > innerHeight) continue;
          for (const fx of [0.2, 0.5, 0.8]) {
            const x = r.left + r.width * fx, py = r.top + r.height / 2;
            const hit = document.elementFromPoint(x, py);
            if (hit && n.parentElement.contains(hit)) visible.push({ n, x, py });
          }
        }
      }
      document.documentElement.classList.add('probe-decorations');
      for (const { n, x, py } of visible) {
        const deco = document.elementFromPoint(x, py)?.closest(DECORATION);
        if (!deco) continue;
        const text = n.data.trim().slice(0, 40);
        const by = deco.getAttribute('src')?.split('/').pop() || deco.className;
        found.set(`${text} | ${by}`, { text, by });
      }
      document.documentElement.classList.remove('probe-decorations');
    }
    scrollTo(0, 0);
    return [...found.values()];
  }, DECORATION);
}
