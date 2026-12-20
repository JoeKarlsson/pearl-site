// The scrapbook's placement math (src/scripts/placement.js), checked without a browser: these run in
// milliseconds and give the same answer on any machine. Run with `node --test tests/unit/*.unit.mjs` (npm test runs them first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../../src/scripts/placement.js';

const { notebookFit, marginSpot, samplePoints, closestPath, moodBoard, insideContained, fitBoard } = globalThis.placement;

test('the notebook fits as it is, shrinks a little, or lies flat when it would be under 85%', () => {
  assert.equal(notebookFit(800, 740), '', 'room to spare: no shrink');
  assert.equal(notebookFit(740, 740), '', 'exactly fits');
  assert.equal(notebookFit(700, 740), '0.946', 'a little short: shrinks to fit');
  assert.equal(notebookFit(629, 740), '0.850', 'the smallest it still pins at');
  assert.equal(notebookFit(628, 740), null, 'any smaller lies flat');
  // a notebook measured before its styles apply reads as every page stacked (33,036px on 2026-12-14): flat
  assert.equal(notebookFit(884, 33_036), null);
  assert.equal(notebookFit(800, 0), '', 'nothing to fit');
  assert.equal(notebookFit(800, Number.NaN), null, 'an unreadable height never pins');
});

test('a jewel clicked off the sheet lands whole on screen, beside the page, between 15% and 85% down', () => {
  const screen = { width: 1440, height: 900 };
  const page = { left: 156, right: 1284 };
  const size = 80;
  // every corner of the random choices: side, how far across, how far down
  for (const side of [0, 0.99]) for (const across of [0, 0.5, 0.99]) for (const down of [0, 0.5, 0.99]) {
    const rolls = [side, across, down];
    const { x, y } = marginSpot(page, screen, size, () => rolls.shift());
    const where = `side ${side}, across ${across}, down ${down}`;
    assert.ok(x - size / 2 >= 0 && x + size / 2 <= screen.width, `${where}: whole across the screen (x ${x})`);
    assert.ok(side < 0.5 ? x <= page.left : x >= page.right, `${where}: beside the page, not over it (x ${x})`);
    assert.ok(y >= screen.height * 0.15 && y <= screen.height * 0.85, `${where}: 15-85% down (y ${y})`);
  }
  // no margin at all (a narrow window): still whole on screen
  const { x } = marginSpot({ left: 0, right: 400 }, { width: 400, height: 800 }, size, () => 0.1);
  assert.ok(x >= size / 2, `whole on a screen with no margin (x ${x})`);
});

test('the sheet checks a 7 by 4 grid of points across itself, all inside it', () => {
  const rect = { left: 10, top: 20, width: 140, height: 80 };
  const points = samplePoints(rect);
  assert.equal(points.length, 28);
  for (const [x, y] of points) assert.ok(x > rect.left && x < rect.left + rect.width && y > rect.top && y < rect.top + rect.height);
  assert.deepEqual(points[0], [20, 30], 'the first cell\'s middle');
});

test('the 404 suggests the nearest page only when it looks like a typo or an old link', () => {
  const paths = ['/about', '/work', '/shop', '/postcards', '/work/blackout-poems', '/contact'];
  assert.equal(closestPath('/abuot', paths), '/about');
  assert.equal(closestPath('/postcard', paths), '/postcards');
  assert.equal(closestPath('/work/blackout-poem', paths), '/work/blackout-poems');
  assert.equal(closestPath('/completely-different-thing', paths), null);
  assert.equal(closestPath('/x', []), null, 'no pages to suggest');
});

// The everything board (DECISIONS.md 2026-12-15): her pieces at their real shapes, her things, and the margin's jewels.
// The pieces are a fixed copy of her work on 2026-12-17 (each picture's height over width, and whether it's words), so a
// picture she adds or takes out in the editor can't fail these; the everything page itself is tested on her current work.
const { readFileSync } = await import('node:fs');
const boardPieces = JSON.parse(readFileSync(new URL('./board-pieces.json', import.meta.url)));
const kitSizes = JSON.parse(readFileSync(new URL('../../src/data/kit-sizes.json', import.meta.url)));
const shape = (src) => kitSizes[src].height / kitSizes[src].width;
const cut = (name) => ({ name, ratio: shape(`/kit/ref/${name}.webp`) });
const boardThings = ['typewriter', 'camera-super8', 'scissors', 'rose', 'shell', 'bow-satin-black', 'lips', 'postcard-back-1'].map(cut);
const boardKinds = [{ names: ['bow-velvet-red', 'bow-velvet-wine'].map(cut), share: 0.15, steps: [110, 140, 170] },
  { names: ['gem-ruby', 'heart-gem-yellow', 'flower-crystal'].map(cut), share: 0.55, steps: [50, 70, 90] },
  { names: ['pearl-heart', 'star-pearl'].map(cut), share: 0.3, steps: [40, 60, 80] }];
const overlapOf = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

// Where a board breaks "two rows of her work first, and never two of her things in a row": one line per thing out of place.
const boxesOf = (board) => [...board.pieces.map((p, i) => ({ ...p, kind: 'piece', i })), ...board.things.map((t) => ({ ...t, kind: 'thing' }))];
const thingsOutOfPlace = (board, width) => {
  const boxes = boxesOf(board);
  // the column a box starts in, and what sits right above it there
  const colW = (width - board.gap * (board.cols - 1)) / board.cols;
  const columnOf = (b) => Math.floor((b.x + 1) / (colW + board.gap));
  const above = (b) => boxes.filter((o) => o !== b && o.y + o.h <= b.y + 1 && columnOf(o) <= columnOf(b) && columnOf(o) + Math.round(o.w / colW) > columnOf(b) - 1 && o.x < b.x + b.w && o.x + o.w > b.x);
  return boxes.filter((b) => b.kind === 'thing').flatMap((t) => {
    const over = above(t);
    if (over.filter((o) => o.kind === 'piece').length < 2) return [`a thing at y ${Math.round(t.y)} has fewer than two pieces above it`];
    const nearest = over.sort((a, b) => b.y + b.h - (a.y + a.h))[0];
    return nearest.kind === 'piece' ? [] : [`the thing at y ${Math.round(t.y)} sits under another thing, not a piece`];
  });
};

for (const width of [1128, 820, 342]) {
  const board = moodBoard({ pieces: boardPieces, things: boardThings, kinds: boardKinds, width });
  const boxes = boxesOf(board);
  const colW = (width - board.gap * (board.cols - 1)) / board.cols;
  const columnOf = (b) => Math.floor((b.x + 1) / (colW + board.gap));

  test(`the everything board at ${width}px: every piece placed once, square-on, inside the board, nothing on top of another`, () => {
    assert.equal(board.pieces.filter(Boolean).length, boardPieces.length);
    for (const b of boxes) assert.ok(b.x >= -0.5 && b.x + b.w <= width + 0.5 && b.y >= 0, `${b.kind} at ${b.x},${b.y} inside`);
    for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) assert.ok(overlapOf(boxes[a], boxes[b]) < 1, `${boxes[a].kind} ${a} and ${boxes[b].kind} ${b} overlap`);
    assert.deepEqual(moodBoard({ pieces: boardPieces, things: boardThings, kinds: boardKinds, width }), board, 'the same board every visit');
  });

  test(`the everything board at ${width}px opens with two rows of her work, and never puts two of her things in a row`, () => {
    assert.deepEqual(thingsOutOfPlace(board, width), []);
    if (width < 600) for (const t of board.things) assert.ok(t.w <= colW * 0.63 && t.h <= colW * 0.63, `a phone's thing ${t.name} stays small (${Math.round(t.w)}x${Math.round(t.h)})`);
  });

  test(`the everything board at ${width}px: her things come steadily, never the same one twice on a screen, and the board ends even`, () => {
    const ys = board.things.map((t) => t.y).sort((a, b) => a - b);
    const longest = Math.max(...ys.slice(1).map((y, k) => y - ys[k]));
    assert.ok(longest < (width < 600 ? 1400 : 900), `no long stretch without one of her things (longest ${Math.round(longest)}px)`);
    for (const a of board.things) for (const b of board.things) if (a !== b && a.name === b.name) assert.ok(Math.abs(a.y - b.y) >= 900, `${a.name} twice within a screen`);
    // a column ends within 140px of the longest, or ends on one of her things (another there would make two in a row)
    const last = Array.from({ length: board.cols }, (_, c) => boxes.filter((b) => columnOf(b) <= c && columnOf(b) + Math.round(b.w / colW) > c).sort((a, b) => b.y + b.h - (a.y + a.h))[0]);
    const longestEnd = Math.max(...last.map((b) => b.y + b.h));
    for (const b of last) assert.ok(longestEnd - (b.y + b.h) < 140 || b.kind === 'thing', `a column ends ${Math.round(longestEnd - b.y - b.h)}px short, on a piece`);
  });

  test(`the everything board at ${width}px: jewels sit on pictures' corners, never on her words or the middle of the picture next door`, () => {
    assert.ok(board.jewels.length >= boardPieces.length / 5, `about one picture in five or more has a jewel (${board.jewels.length})`);
    for (const j of board.jewels) {
      const own = board.pieces[j.piece];
      assert.ok(!boardPieces[j.piece].words, 'never on a poem');
      assert.ok(j.w <= own.w * 0.5 + 0.01, 'no bigger than half its picture');
      const ratio = [...boardKinds.flatMap((k) => k.names)].find((n) => n.name === j.name).ratio;
      const box = { x: own.x + j.x, y: own.y + j.y, w: j.w, h: j.w * ratio };
      board.pieces.forEach((p, k) => {
        if (k === j.piece) return;
        if (boardPieces[k].words) assert.equal(overlapOf(box, p), 0, `a jewel on poem ${k}`);
        else assert.ok(overlapOf(box, { x: p.x + p.w / 4, y: p.y + p.h / 4, w: p.w / 2, h: p.h / 2 }) <= p.w * p.h * 0.025 + 0.01, `a jewel on the middle of piece ${k}`);
      });
    }
  });
}

// Pearl taking one picture out of dirty kiss in the CMS (2026-12-17) left a wide piece as a column's only opening piece,
// and a wide thing landing on a column that ended on one of her things; the board holds its order whatever she removes.
test('the everything board keeps her things under two pieces whichever picture she takes out', () => {
  const bad = [];
  for (const width of [1128, 820]) for (let k = 0; k < boardPieces.length; k++) {
    const pieces = boardPieces.filter((_, j) => j !== k);
    bad.push(...thingsOutOfPlace(moodBoard({ pieces, things: boardThings, kinds: boardKinds, width }), width).map((m) => `without picture ${k} at ${width}px: ${m}`));
  }
  assert.deepEqual(bad, []);
});

test('a click in the viewer is on the picture only where the fitted picture is, not the empty band round it', () => {
  // a 1000x500 box holding a tall 400x800 picture: fitted to 250x500, centred from x 375 to 625
  const box = { left: 0, top: 0, right: 1000, bottom: 500, width: 1000, height: 500 };
  assert.equal(insideContained(box, 400, 800, 500, 250), true, 'the middle');
  assert.equal(insideContained(box, 400, 800, 376, 10), true, 'just inside its left edge');
  assert.equal(insideContained(box, 400, 800, 374, 250), false, 'the band to its left');
  assert.equal(insideContained(box, 400, 800, 900, 250), false, 'the band to its right');
  // a wide picture leaves bands above and below instead
  assert.equal(insideContained(box, 2000, 500, 500, 100), false, 'above a wide picture');
  assert.equal(insideContained(box, 2000, 500, 500, 250), true);
  assert.equal(insideContained(box, 0, 0, 900, 250), true, 'not loaded yet: the whole box');
  // pushed right (object-position 100%), as on a wide screen: it runs from x 750 to 1000
  assert.equal(insideContained(box, 400, 800, 800, 250, 1), true);
  assert.equal(insideContained(box, 400, 800, 500, 250, 1), false, 'the middle is now the empty band');
});

test('a short board can bring her things in from the start', () => {
  const pieces = Array.from({ length: 12 }, () => ({ ratio: 1.25, words: false }));
  const things = [{ name: 'ref/rose', ratio: 1.4 }];
  const kinds = [{ names: [{ name: 'ref/pearl', ratio: 1 }], share: 1, steps: [30, 35, 40] }];
  // 1200 wide: 6 columns, so 12 pieces are exactly the two opening rows and leave no room for a thing among them
  const usual = moodBoard({ pieces, things, kinds, width: 1200 });
  const open = moodBoard({ pieces, things, kinds, width: 1200, openRows: 0 });
  const among = (b) => b.things.filter((t) => t.y < Math.max(...b.pieces.map((p) => p.y))).length;
  assert.equal(among(usual), 0);
  assert.ok(among(open) > 0, 'things among the pieces');
});

test('a collage beside the contents fills the list\'s height, or as much of its box as its columns allow', () => {
  const pieces = Array.from({ length: 11 }, (_, k) => ({ ratio: [1.25, 0.8, 1.5][k % 3], words: false }));
  const things = [{ name: 'ref/rose', ratio: 1.4 }];
  const kinds = [{ names: [{ name: 'ref/pearl', ratio: 1 }], share: 1, steps: [30, 35, 40] }];
  const heightAt = (w) => moodBoard({ pieces, things, kinds, width: w, openRows: 0 }).height;
  const { layoutWidth, shrink } = fitBoard({ heightAt, width: 480, room: 860 });
  const shownH = heightAt(layoutWidth) * shrink, shownW = layoutWidth * shrink;
  assert.ok(shownH <= 860.5 && shownW <= 480.5, 'inside its box');
  assert.ok(Math.max(shownH / 860, shownW / 480) > 0.99, 'fills it one way');
  assert.ok(Math.min(shownH / 860, shownW / 480) > 0.75, 'and most of it the other');
  // a two-piece series fills as much as the largest it's drawn at allows
  assert.equal(fitBoard({ heightAt: () => 100, width: 480, room: 860 }).shrink, 3);
});

test('moodBoard: a last piece ends the board, two columns wide in the lower right', () => {
  const pieces = [...Array.from({ length: 14 }, (_, k) => ({ ratio: [1.3, .8, 1][k % 3] })), { ratio: .62, words: true, last: true }];
  for (const width of [1100, 600]) {
    const board = placement.moodBoard({ pieces, things: [], kinds: [{ names: [{ name: 'ref/pearl', ratio: 1 }], share: 1, steps: [30, 35, 40] }], width });
    const card = board.pieces.at(-1);
    assert.ok(Math.abs(card.x + card.w - width) < 1, `flush right at ${width}`);
    assert.ok(board.pieces.slice(0, -1).every((p) => p.x + p.w <= card.x + 1 || p.y + p.h <= card.y + 1), `nothing below it at ${width}`);
    assert.ok(card.w > width / 4, `two columns wide at ${width}`);
  }
});

// The stickers' fades never played (Joe, 2026-12-15: "it just vaporizes instantly"): an opacity keyframe on an animation
// added onto a piece's own place (composite 'add') adds to 1 and clamps there. Fades run as their own track (fade()).
test('no animation fades while it adds onto a piece (opacity clamps at 1 there)', async () => {
  const source = readFileSync(new URL('../../src/scripts/scrapbook.js', import.meta.url), 'utf8');
  const bad = [];
  for (let at = source.indexOf('.animate('); at !== -1; at = source.indexOf('.animate(', at + 1)) {
    // the whole call, to its closing bracket
    let depth = 0, end = at + '.animate'.length;
    do { const ch = source[end++]; if (ch === '(') depth++; else if (ch === ')') depth--; } while (depth > 0 && end < source.length);
    const call = source.slice(at, end);
    if (/opacity/.test(call) && /composite: 'add'/.test(call)) bad.push(source.slice(0, at).split('\n').length);
  }
  assert.deepEqual(bad, [], `lines of scrapbook.js: ${bad.join(', ')}`);
});

test('moodBoard: no two jewels land on each other, at any width', () => {
  const kinds = [{ names: [{ name: 'ref/pearl', ratio: 1 }, { name: 'ref/gem', ratio: 1.2 }], share: 1, steps: [50, 70, 90] }];
  const pieces = Array.from({ length: 60 }, (_, k) => ({ ratio: [1.3, .8, 1, 1.5][k % 4] }));
  for (const width of [360, 600, 1100, 1400]) {
    const board = placement.moodBoard({ pieces, things: [], kinds, width });
    const boxes = board.jewels.map((j) => { const p = board.pieces[j.piece]; return { x: p.x + j.x, y: p.y + j.y, w: j.w, h: j.w }; });
    const touching = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));
    assert.equal(touching.length, 0, `${touching.length} overlapping jewels at ${width}`);
  }
});

test('moodBoard: no jewel lands near its twin, even when a bag runs low', () => {
  const pieces = Array.from({ length: 97 }, (_, k) => ({ ratio: [0.7, 1, 1.4][k % 3] }));
  const gems = (names) => names.map((name) => ({ name, ratio: 1 }));
  // the kit's counts (collage.ts): 3 bows, 8 gems, 5 pearls
  const names = (kind, n) => Array.from({ length: n }, (_, k) => `${kind}-${k}`);
  const kinds = [{ names: gems(names('bow', 3)), share: 0.15, steps: [110, 140, 170] }, { names: gems(names('gem', 8)), share: 0.55, steps: [50, 70, 90] },
    { names: gems(names('pearl', 5)), share: 0.3, steps: [40, 60, 80] }];
  for (const width of [360, 900, 1300]) {
    const { pieces: placed, jewels } = moodBoard({ pieces, things: [], kinds, width, openRows: 0 });
    const at = jewels.map((j) => ({ name: j.name, x: placed[j.piece].x + j.x, y: placed[j.piece].y + j.y }));
    const twins = at.filter((a, i) => at.some((b, k) => k > i && b.name === a.name && Math.hypot(a.x - b.x, a.y - b.y) < 300));
    assert.deepEqual(twins, [], `width ${width}`);
  }
});

// a page tabbed into opens the notebook at the still point between turns
test('each spread lies open at its own still point', () => {
  const { spreadProgress } = globalThis.placement;
  const turns = 6;
  for (let k = 0; k <= turns; k++) assert.equal(Math.round(spreadProgress(k, turns) * turns * 1.08), k, `spread ${k} reads back as itself`);
  assert.equal(spreadProgress(turns + 2, turns), 1, 'never past the end');
  assert.equal(spreadProgress(-1, turns), 0, 'never before the start');
});

// "I want to be able to control it as it swipes around" (Joe, DECISIONS.md 2026-12-20): a page grabbed and dragged
test('a grabbed page turns so the spot grabbed stays under the pointer', () => {
  const { grabTurn, grabEnd, leafAt, leafTurn, grabLeaf } = globalThis.placement;
  const page = 600;
  assert.equal(grabTurn(450, 450, page, 0), 0, 'not moved: lies flat');
  assert.equal(grabTurn(450, 0, page, 0), 0.5, 'the spot at the spine: standing up');
  assert.equal(grabTurn(450, -450, page, 0), 1, 'mirrored across: turned over');
  assert.equal(grabTurn(450, -900, page, 0), 1, 'never past turned over');
  assert.equal(grabTurn(-450, -450, page, 1), 1, 'a turned leaf grabbed on the left page starts turned');
  assert.equal(grabTurn(-450, 0, page, 1), 0.5);
  assert.ok(grabTurn(20, 10, page, 0) < 0.11, 'grabbed by the spine, a 10px twitch barely moves it (it would stand up with no floor)');
  assert.equal(grabEnd(0.4, 0), 0, 'let go short of halfway: falls back');
  assert.equal(grabEnd(0.6, 0), 1, 'past halfway: turns over');
  assert.equal(grabEnd(0.1, 0.5), 1, 'a flick toward turning turns it');
  assert.equal(grabEnd(0.9, -0.5), 0, 'a flick back lays it back');
  assert.equal(grabTurn(300, 300, page, 0.5), 0.5, 'a leaf picked up partway over stays where it was');
  assert.ok(grabTurn(300, 200, page, 0.5) > 0.5, 'and moves on from there');
  // leafAt inverts the scroll's own turn (leafTurn, which scrapbook.js's frame draws)
  for (const e of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) assert.ok(Math.abs(leafTurn(leafAt(3, e), 3) - e) < 1e-9, `e ${e} round-trips`);
});

// "Nothing's happening" (Joe, 2026-12-20): a scroll stops the moment a page lands, at the very edge of the still
// stretch, and a cutoff there refused every press. Anywhere the notebook lies, a press picks up a page.
test('a press picks up a page anywhere the notebook lies', () => {
  const { grabLeaf } = globalThis.placement;
  const turns = 7;
  for (let x = 0; x <= turns * 1.08; x += 0.001) {
    const right = grabLeaf(x, turns, true), left = grabLeaf(x, turns, false);
    assert.ok(right || left, `x ${x.toFixed(3)}: some page to pick up`);
  }
  assert.deepEqual(grabLeaf(0, turns, true), { leaf: 0, e: 0 }, 'first spread, right page: the first leaf');
  assert.equal(grabLeaf(0, turns, false), null, 'nothing before the first spread');
  assert.deepEqual(grabLeaf(0.7997, turns, true), { leaf: 1, e: 0 }, 'where Joe\'s scroll stopped, as page 1 landed: the next page');
  assert.deepEqual(grabLeaf(0.7997, turns, false), { leaf: 0, e: 1 }, 'and back');
  assert.deepEqual(grabLeaf(0.21, turns, true), { leaf: 0, e: 0 }, 'barely lifted: still the page lying there');
  assert.deepEqual(grabLeaf(0.8, turns, true), { leaf: 1, e: 0 }, 'landed: the right page is the next leaf');
  assert.deepEqual(grabLeaf(0.8, turns, false), { leaf: 0, e: 1 }, 'and the left page the one just turned');
  assert.equal(grabLeaf(0.5, turns, false).leaf, 0, 'mid-turn, the moving leaf, either side');
  assert.deepEqual(grabLeaf(turns * 1.08, turns, false), { leaf: turns - 1, e: 1 }, 'the last spread: back only');
  assert.equal(grabLeaf(turns * 1.08, turns, true), null);
});
