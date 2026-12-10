// Writes WebP copies of every photo in preview/public/kit (480 and 960 px wide, and full size) to kit/w/,
// for the srcset that components/Photo.astro builds. Run after adding photos:
//   node scripts/photo-variants.mjs
// Pearl's uploads will come from Storyblok's image service instead, which resizes on request.
import { readdirSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const sharp = createRequire(new URL('../preview/package.json', import.meta.url))('sharp');
const kit = new URL('../preview/public/kit/', import.meta.url).pathname;
const out = `${kit}w/`;
mkdirSync(out, { recursive: true });
let made = 0;
for (const file of readdirSync(kit).filter((f) => /\.(jpe?g|webp)$/i.test(f))) {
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
console.log(`${made} new variants in ${out}`);
