// Every photo format the editor lets Pearl upload (tina/config.ts, media.accept) gets its sized copies from the
// build's photo step, instead of stopping the build (fix commit f97b174: a PNG stopped it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';

const sharp = createRequire(import.meta.url)('sharp');
const kit = new URL('../../public/kit/', import.meta.url).pathname;
const script = new URL('../../../scripts/photo-variants.mjs', import.meta.url).pathname;
const accepted = readFileSync(new URL('../../tina/config.ts', import.meta.url), 'utf8').match(/accept: \[([^\]]+)\]/)[1].match(/image\/\w+/g);
const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const prefix = 'zz-upload-test-';
// the files the photo step writes besides the copies, put back as they were
const written = [`${kit}w/sources.json`, new URL('../../src/data/kit-sizes.json', import.meta.url).pathname];

test('a photo she uploads in any format the editor accepts gets its sized copies', async () => {
  assert.deepEqual(accepted.filter((type) => !extension[type]), [], 'a format this test has no file for');
  const before = written.map((f) => readFileSync(f, 'utf8'));
  try {
    for (const type of accepted) {
      await sharp({ create: { width: 600, height: 400, channels: 3, background: '#ff0b0b' } })
        .toFormat(extension[type] === 'jpg' ? 'jpeg' : extension[type]).toFile(`${kit}${prefix}${extension[type]}.${extension[type]}`);
    }
    execFileSync('node', [script], { stdio: 'pipe' });
    for (const type of accepted) {
      for (const w of [160, 320, 480, 600]) assert.ok(existsSync(`${kit}w/${prefix}${extension[type]}-${w}.webp`), `${type}: no ${w}px copy`);
    }
  } finally {
    for (const dir of [kit, `${kit}w/`]) for (const f of readdirSync(dir)) if (f.startsWith(prefix)) rmSync(dir + f);
    written.forEach((f, i) => writeFileSync(f, before[i]));
  }
});
