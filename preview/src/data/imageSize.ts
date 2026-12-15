// The real width and height of a photo or piece in public/kit, so pages reserve its space before it loads
// (no layout shift). scripts/photo-variants.mjs writes kit-sizes.json, and lists only sources whose sized copies it
// has made. A photo Pearl just uploaded isn't listed until the next build: the editor's live preview (rendered on
// Cloudflare, with no disk to read) shows it unsized, and the build itself fails instead (`required`).
import sizes from './kit-sizes.json' with { type: 'json' };

// In the editor, Tina Cloud hands photos back on its CDN (https://assets.tina.io/<project>/<file>, the file's path
// under public/kit). One the site already has maps back to its /kit copy; one just uploaded stays on the CDN, the
// only place it exists until the next deploy.
const tinaMedia = /^https:\/\/assets\.tina\.io\/[^/]+\//;
export function kitPath(src: string) {
  if (!tinaMedia.test(src)) return src;
  const local = src.replace(tinaMedia, '/kit/');
  return local in sizes ? local : src;
}

export function sizeOf(publicPath: string, { required }: { required: boolean }) {
  const size = (sizes as Record<string, { width: number; height: number; cutout?: boolean; vector?: boolean }>)[publicPath];
  if (!size && required) throw new Error(`No sizes for ${publicPath}: run node scripts/photo-variants.mjs`);
  return size;
}
