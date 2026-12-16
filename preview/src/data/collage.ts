import { scale } from './scale';
// The collage's small pieces: the bows, gems and pearls down every page's margins (Scatter.astro), and on the corners of
// her pictures on the everything board (EverythingBody.astro), at the same sizes, so the board's jewels match the rest of
// the site ("why are the Tchotchkis so much bigger on this page than any other pages?", Joe, 2026-12-15).
const bows = ['bow-velvet-red', 'bow-velvet-wine', 'bow-orange'];
const gems = ['gem-ruby', 'gem-pink-oval', 'heart-gem-yellow', 'flower-crystal', 'flower-crystal-pink', 'sequin', 'star-gold-big', 'star-chrome-small'];
const pearls = ['pearl-blob', 'pearl-heart', 'star-pearl', 'star-pearl-small', 'stars-pearl-pair'];
// kind: [names, share, widths from the size scale]. Mostly gems: "We're also very bow heavy. I want more gems" (Joe, 2026-12-11)
export const kinds = [[bows, 0.15, scale.bow], [gems, 0.55, scale.jewel], [pearls, 0.3, scale.pearl]] as const;

// Her bigger things, which get a spot of their own on the everything board, as the typewriter, scissors and camera do on
// her vision board. Paths under public/kit. The rose, black satin bow and red tape are cut from her board (licensed, Joe, 2026-12-15).
export const boardThings = ['ref/typewriter', 'ref/camera-super8', 'ref/scissors', 'ref/rose', 'ref/shell', 'oyster', 'ref/bow-satin-black',
  'ref/lips', 'ref/notepad', 'ref/postcard-back-1', 'ref/postcard-back-2', 'collage-flower-bw', 'garden-flower', 'envelope',
  'ref/notebook-spread', 'ref/tape-red-square',
  'ref/blob-05', 'ref/blob-14', 'ref/blob-25', 'ref/blob-36', 'ref/blob-44'];

// A band of stickers (StickerField) or a few on a sheet's corner, picked by a seed (the page's path), so each page has its
// own and keeps it every visit, never the same sticker twice in one band (Joe, 2026-12-15: "I'm seeing repeats of things
// right next to each other"; every product page carried the identical band). Sizes from the site's one scale.
type StickerName = 'pearl' | 'starGold' | 'starChrome' | 'starPink' | 'starSilver' | 'starConfetti' | 'pushpin' | 'tape' | 'tapeGingham' | 'tapeVertical' | 'envelope';
export type Placed = { name: StickerName; x: string; y: string; size: string; rotate?: number };
const seeded = (seed: string) => {
  let h = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11);
  return () => ((h = (h * 1664525 + 1013904223) >>> 0) / 2 ** 32);
};
const STARS: StickerName[] = ['starGold', 'starChrome', 'starPink', 'starSilver'];
// the scale's steps for a sticker: stars are jewels (64/88), the pearl a pearl (56/72), tape and the big things their own
const sizeOf = (name: StickerName, rand: () => number) => {
  const steps: Record<string, number[]> = { pearl: [56, 72], pushpin: [56], tapeVertical: [64], tape: [120, 180], tapeGingham: [120, 180], starConfetti: [140, 160], envelope: [160, 200] };
  const list = steps[name] ?? [64, 88];
  return list[Math.floor(rand() * list.length)];
};
// avoid: stickers already close by (a clipboard's corner ones), so the band doesn't repeat them
export function band(seed: string, flavor: 'tape' | 'confetti' | 'mixed' = 'mixed', avoid: string[] = []): Placed[] {
  const rand = seeded(seed);
  const shuffled = <T,>(list: T[]) => [...list].map((v) => [rand(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const big: StickerName = flavor === 'confetti' ? 'starConfetti' : flavor === 'tape' ? (rand() < .5 ? 'tape' : 'tapeGingham') : shuffled<StickerName>(['envelope', 'starConfetti', 'tapeGingham'])[0];
  const stars = shuffled(STARS.filter((n) => !avoid.includes(n))).slice(0, 2);
  const small: StickerName = avoid.includes('pearl') ? 'pushpin' : 'pearl';
  const names = shuffled<StickerName>([big, ...stars, small, ...(small === 'pearl' && rand() < .4 ? ['pushpin' as StickerName] : [])]);
  // spread across the band, each in its own stretch, nudged within it
  return names.map((name, k) => {
    const size = sizeOf(name, rand);
    const stretch = 84 / names.length;
    return { name, x: `${Math.round(2 + k * stretch + rand() * stretch * .5)}%`, y: `${Math.round(rand() * Math.max(0, 140 - size * .8))}px`, size: `${size}px`, rotate: Math.round(rand() * 40 - 20) };
  });
}
// a sheet's few corner stickers: distinct stars and a pearl, picked by the page
export function cornerStickers(seed: string, count: number): StickerName[] {
  const rand = seeded(seed);
  return [...STARS, 'pearl' as StickerName].map((v) => [rand(), v] as const).sort((x, y) => x[0] - y[0]).map(([, v]) => v).slice(0, count);
}
