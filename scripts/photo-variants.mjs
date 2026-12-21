// Writes WebP copies of every photo in preview/public/kit (160, 480 and 960 px wide, and full size) to kit/w/,
// for the srcset that components/Photo.astro builds. Run after adding photos:
//   node scripts/photo-variants.mjs
// `npm run build` runs it too, so a photo Pearl uploads in the editor gets its copies when the site builds.
import { readdirSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';

const sharp = createRequire(new URL('../preview/package.json', import.meta.url))('sharp');
const kit = new URL('../preview/public/kit/', import.meta.url).pathname;
const out = `${kit}w/`;
mkdirSync(out, { recursive: true });
// The hash of each source its copies were made from: a replaced photo (same name, new picture) gets new copies.
// File times can't say this, since git checkouts don't keep them.
const sourcesFile = `${out}sources.json`;
const sources = existsSync(sourcesFile) ? JSON.parse(readFileSync(sourcesFile, 'utf8')) : {};
const changed = new Set();
const current = [...readdirSync(kit), ...readdirSync(`${kit}ref`).map((f) => `ref/${f}`)].filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
for (const file of current) {
  const hash = createHash('sha256').update(readFileSync(kit + file)).digest('hex');
  if (sources[file] && sources[file] !== hash) changed.add(file);
  sources[file] = hash;
}
const fresh = (file, dest) => existsSync(dest) && !changed.has(file);
let made = 0;
for (const file of readdirSync(kit).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))) {
  const name = file.replace(/\.\w+$/, '');
  const { width } = await sharp(kit + file).metadata();
  // 160 for contents thumbnails; 320, 480 and 640 for the everything wall's tiles (120-400 px wide, at 1.75-3x a phone
  // without them picked 480 or 960); 960 for columns; and one at full size so no screen falls back to the original.
  // components/Photo.astro lists the same widths.
  for (const w of [...[160, 320, 480, 640, 960].filter((x) => x < width), width]) {
    const dest = `${out}${name}-${w}.webp`;
    if (fresh(file, dest)) continue;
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
    if (fresh(file, dest)) continue;
    mkdirSync(dirname(dest), { recursive: true });
    await sharp(kit + file).resize({ width: w }).webp({ quality: 82 }).toFile(dest);
    made++;
  }
}
writeFileSync(sourcesFile, `${JSON.stringify(sources, Object.keys(sources).sort(), 2)}\n`);
// Each photo's and piece's width and height, for Photo.astro and Cutout.astro: the editor's live preview renders
// them on Cloudflare, where there's no disk to read. A source listed here has its copies, made above.
// `cutout` marks a picture with see-through parts (a piece cut out of its paper), which the oracle leaves out.
const sizes = {};
for (const file of current.sort()) {
  const { width, height } = await sharp(kit + file).metadata();
  const { isOpaque } = await sharp(kit + file).stats();
  sizes[`/kit/${file}`] = isOpaque ? { width, height } : { width, height, cutout: true };
}
// her drawings retraced as SVG (the oyster) need no copies: their shape comes from the viewBox, and `vector` tells
// Cutout.astro to skip the srcset
for (const file of readdirSync(kit).filter((f) => /\.svg$/i.test(f)).sort()) {
  const [, , width, height] = readFileSync(kit + file, 'utf8').match(/viewBox="([^"]+)"/)[1].trim().split(/[\s,]+/).map(Number);
  sizes[`/kit/${file}`] = { width, height, cutout: true, vector: true };
}
writeFileSync(new URL('../preview/src/data/kit-sizes.json', import.meta.url), `${JSON.stringify(sizes, null, 2)}\n`);
console.log(`${made} new variants in ${out}`);
