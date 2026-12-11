// Writes WebP copies of every photo in preview/public/kit (480 and 960 px wide, and full size) to kit/w/,
// for the srcset that components/Photo.astro builds. Run after adding photos:
//   node scripts/photo-variants.mjs
// `npm run build` runs it too, so a photo Pearl uploads in the editor gets its copies when the site builds.
import { readdirSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';

const sharp = createRequire(new URL('../preview/package.json', import.meta.url))('sharp');
const kit = new URL('../preview/public/kit/', import.meta.url).pathname;
const out = `${kit}w/`;
mkdirSync(out, { recursive: true });
let made = 0;
for (const file of readdirSync(kit).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))) {
  const name = file.replace(/\.\w+$/, '');
  const { width } = await sharp(kit + file).metadata();
  // 480 and 960 for phones and columns, and one at full size so no screen falls back to the original
  for (const w of [...[480, 960].filter((x) => x < width), width]) {
    const dest = `${out}${name}-${w}.webp`;
    if (existsSync(dest)) continue;
    await sharp(kit + file).resize({ width: w }).webp({ quality: 78 }).toFile(dest);
    made++;
  }
}
// Collage pieces, the stickers in kit/ and the cutouts in kit/ref/, are shown 40-250 px wide, so they also get
// 240 and 480 px copies for the srcset that data/cutout.ts builds. Their originals stay untouched as the full size.
const pieces = [
  ...readdirSync(kit).filter((f) => /\.webp$/i.test(f)),
  ...readdirSync(`${kit}ref`).filter((f) => /\.webp$/i.test(f)).map((f) => `ref/${f}`),
];
for (const file of pieces) {
  const name = file.replace(/\.\w+$/, '');
  const { width } = await sharp(kit + file).metadata();
  for (const w of [240, 480].filter((x) => x < width)) {
    const dest = `${out}${name}-${w}.webp`;
    if (existsSync(dest)) continue;
    mkdirSync(dirname(dest), { recursive: true });
    await sharp(kit + file).resize({ width: w }).webp({ quality: 82 }).toFile(dest);
    made++;
  }
}
console.log(`${made} new variants in ${out}`);
