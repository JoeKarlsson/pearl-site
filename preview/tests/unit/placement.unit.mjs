// The scrapbook's placement math (src/scripts/placement.js), checked without a browser: these run in
// milliseconds and give the same answer on any machine. Run with `node --test tests/unit/*.unit.mjs` (npm test runs them first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../../src/scripts/placement.js';

const { notebookFit, marginSpot, samplePoints, closestPath } = globalThis.placement;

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
