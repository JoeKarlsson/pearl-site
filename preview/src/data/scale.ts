// The one size scale for Pearl's tchotchkes (Joe, 2026-12-15: "The Tchotchki sizes vary wildly across the site").
// Small, middle and large widths in px per kind; phones show every one at 0.7 (`.deco`, `.sticker`). Deco and Sticker
// snap any width to the nearest step of its kind, and refuse a width that isn't px, so no page can drift off the scale.
// Her bigger things (typewriter, camera, lips, postcards, notebooks, the oyster) aren't tchotchkes and keep their own.
export const scale = {
  pearl: [40, 56, 72],
  jewel: [48, 64, 88],
  bow: [96, 128, 160],
  blob: [48, 100, 160],
  tape: [90, 120, 180],
} as const;
export type Kind = keyof typeof scale;
export const PHONE = 0.7;

// a kit name (`ref/bow-velvet-red`, `blob-26`) or a sticker name (`starGold`, `pearl`)
export function kindOf(name: string): Kind | undefined {
  const n = name.replace(/^.*\//, '').replace(/\.\w+$/, '');
  if (/^bow-|^bow$/.test(n)) return 'bow';
  if (/^blob-/.test(n)) return 'blob';
  if (/^tape(-|$|[A-Z])/.test(n) && n !== 'tape-red-square') return 'tape';
  if (/^(pearl|star-pearl|stars-pearl|pushpin)/.test(n)) return 'pearl';
  if (/^(gem-|heart-gem|flower-crystal|sequin|star-|star[A-Z])/.test(n) && n !== 'starConfetti') return 'jewel';
  return undefined;
}

// the nearest step for `name` to a width in px; a width that isn't px is refused for a tchotchke
export function snap(name: string, width: string): string {
  const kind = kindOf(name);
  if (!kind) return width;
  const px = /^(\d+(?:\.\d+)?)px$/.exec(width);
  if (!px) throw new Error(`${name}: tchotchke widths are px on the size scale (src/data/scale.ts), not "${width}"`);
  const want = Number(px[1]);
  return `${scale[kind].reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a))}px`;
}
