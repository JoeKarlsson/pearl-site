// The site's scripts load by URL (Layout.astro), which Vite copies as they are unless astro.config.mjs minifies them:
// scrapbook.js went out as 100 KB of source with its comments, and it holds first paint on every page (fixed 2026-12-21).
// Reads the build, so it runs after `npm run build`, as `npm test` does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../../.cloudflare/output/v1/workers/default/assets/_astro/', import.meta.url);
const scripts = readdirSync(dir).filter((f) => f.endsWith('.js'));

test('every script the pages load ships minified', () => {
  assert.ok(scripts.some((f) => f.startsWith('scrapbook.')), 'the build has scrapbook.js');
  const commented = scripts.filter((f) => /^\s*\/\/ /m.test(readFileSync(new URL(f, dir), 'utf8')));
  assert.deepEqual(commented, []);
});
