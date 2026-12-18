// No browser test waits on the real clock (Joe, DECISIONS.md 2026-12-17). A wait for a fixed time, for a few of the
// browser's frames or for an animation to end passes on a fast machine and runs out on CI's busier one; every flaky
// test that day was one. Tests move the fake clock instead (tests/fixtures.mjs: page.advance, page.until,
// page.untilStill), which is the one file allowed to touch frames and animations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const tests = new URL('../', import.meta.url);
const REAL_CLOCK = [
  [/waitForTimeout\(/, 'a fixed wait'],
  [/\bset(Timeout|Interval)\(/, 'a timer'],
  [/requestAnimationFrame/, "a wait for the browser's frames"],
  [/\.finished\b/, 'a wait for an animation to end'],
];

const realClockWaits = (source) =>
  source.split('\n').flatMap((line, i) => (line.trim().startsWith('//') ? [] : REAL_CLOCK.filter(([re]) => re.test(line)).map(([, what]) => `line ${i + 1}: ${what}`)));

test('no browser test waits on the real clock', () => {
  const found = readdirSync(tests)
    .filter((f) => f.endsWith('.mjs') && f !== 'fixtures.mjs')
    .flatMap((f) => realClockWaits(readFileSync(new URL(f, tests), 'utf8')).map((w) => `${f} ${w}`));
  assert.deepEqual(found, []);
});

test('the real-clock check sees each kind of wait, and not a comment about one', () => {
  assert.deepEqual(realClockWaits('await page.waitForTimeout(500);'), ['line 1: a fixed wait']);
  assert.deepEqual(realClockWaits('x\n  setTimeout(done, 9);'), ['line 2: a timer']);
  assert.deepEqual(realClockWaits('await new Promise(requestAnimationFrame);'), ["line 1: a wait for the browser's frames"]);
  assert.deepEqual(realClockWaits('await a.finished;'), ['line 1: a wait for an animation to end']);
  assert.deepEqual(realClockWaits('// never waitForTimeout: the page stands still'), []);
  assert.deepEqual(realClockWaits('await page.untilStill("rest");'), []);
});
