import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const src = new URL('../../src/', import.meta.url);
const styled = readdirSync(src, { recursive: true }).filter((f) => /\.(css|astro)$/.test(f));

// text follows the reader's browser text size only when its sizes are in rem or em (fixed 2026-12-10, 642fce4)
test('no font size is set in px', () => {
  const px = styled.flatMap((file) => readFileSync(new URL(file, src), 'utf8').split('\n')
    .flatMap((line, i) => (/font(-size)?:[^;"}]*\d+(\.\d+)?px/.test(line) ? [`${file}:${i + 1}`] : [])));
  assert.deepEqual(px, []);
});

// each Lora face needs a Georgia fallback of the same weight and style, sized to match: without the upright one the
// postcard's text jumped when Lora arrived (fixed 2026-12-13, 34d53fb)
test('every Lora face has a matching fallback', () => {
  const faces = [...readFileSync(new URL('styles/base.css', src), 'utf8').matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => ({
    family: body.match(/font-family:\s*"([^"]+)"/)[1],
    weight: body.match(/font-weight:\s*(\d+)/)?.[1] ?? '400',
    style: body.match(/font-style:\s*(\w+)/)?.[1] ?? 'normal',
  }));
  const key = (f) => `${f.weight} ${f.style}`;
  const lora = faces.filter((f) => f.family === 'Lora').map(key);
  assert.ok(lora.length > 0, 'base.css has Lora faces');
  assert.deepEqual(lora.filter((k) => !faces.some((f) => f.family === 'Lora fallback' && key(f) === k)), []);
});
