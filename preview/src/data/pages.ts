// Pearl's notebook pages (about, contact, postcards and any she adds in the editor): src/content/pages/*.json, each
// a list of sections (tina/schema.ts `pages`), its file name its address. Rendered by components/bodies/PageBody.astro.
import { series, products } from './site';
import type { RichContent } from '../lib/richText';

// how busy a page's margin collage is (Scatter.astro): usual, light (every other piece) or none
export type Density = 'usual' | 'light' | 'none';
export type Seo = { title?: string | null; description?: string | null; image?: string | null } | null | undefined;
export type CornerStickerName = 'gold-star' | 'big-gold-star' | 'pink-star' | 'oyster' | 'pearl' | 'pushpin' | 'bow';
export type Card = { text: string; label?: string | null; link?: string | null };
type Corner = CornerStickerName | null | undefined;
type Maybe<T> = T | null | undefined;
// In the files each section names its layout in _template; in the editor Tina hands it over as __typename
// (PagesSectionsWritingPicture), so sectionKind reads either.
type Tagged = { _template?: string; __typename?: string; anchor?: Maybe<string> };
type Section = Tagged &
  (
    | { text: RichContent; bigFirst?: Maybe<boolean>; paper?: Maybe<string>; sticker?: Corner; picture: string; pictureAlt: string;
        look?: Maybe<'full' | 'taped' | 'cutout'>; side?: Maybe<'right' | 'left'> }
    | { left: RichContent; right: RichContent; leftSticker?: Corner; rightSticker?: Corner }
    | { text: RichContent; sticker?: Corner }
    | { left: RichContent; right: RichContent; leftCards?: Maybe<Card[]>; rightCards?: Maybe<Card[]>; leftSticker?: Corner;
        rightSticker?: Corner; tapedPicture?: Maybe<string>; tapedPictureAlt?: Maybe<string> }
    | { text: RichContent; stamp?: Maybe<string> }
    | { strip: 'confetti' | 'tape' }
  );
export type Page = { slug: string; title: string; stickerSheet?: Maybe<boolean>; collage?: Maybe<Density>; sections?: Maybe<Section[]>; seo?: Seo };

const kinds = ['writingPicture', 'twoPages', 'onePage', 'postcard', 'envelope', 'cards', 'clippings', 'stickers'] as const;
export type SectionKind = (typeof kinds)[number];
export const sectionKind = (section: Tagged): SectionKind => {
  const name = section._template ?? section.__typename?.replace(/^PagesSections/, '').replace(/^./, (c) => c.toLowerCase());
  const kind = kinds.find((k) => k === name);
  if (!kind) throw new Error(`A page section has a layout the site doesn't know: "${name}"`);
  return kind;
};

// the other files in the folder are their own collections, with pages of their own
const notPages = new Set(['bibliography', 'not-found']);
const files = import.meta.glob<Omit<Page, 'slug'>>('../content/pages/*.json', { eager: true, import: 'default' });
export const pages: Page[] = Object.entries(files)
  .map(([path, page]) => ({ slug: path.replace(/^.*\/|\.json$/g, ''), ...page }))
  .filter((page) => !notPages.has(page.slug));

// Every public page's path, for the sitemap (and the 404's closest-page guess, which reads the sitemap).
// A page added under src/pages must be added here; tests/site.spec.mjs fails if the two drift.
export const publicPaths = [
  '/',
  '/work',
  '/work/everything',
  '/shop',
  '/bibliography',
  ...pages.map((p) => `/${p.slug}`),
  ...series.map((s) => `/work/${s.slug}`),
  ...products.map((p) => `/shop/${p.slug}`),
];
