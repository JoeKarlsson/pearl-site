// Pearl's content lives in src/content/*.json, which she edits in TinaCMS (tina/config.ts); this file gives it
// types and keeps the parts that are layout, not content (the series groups and the sticker kit).
// Copy in quotes is hers, verbatim (Canva draft and Squarespace, 2026-12-09); a missing field is a fact we don't
// have yet, and the page says it's needed.
import type { Seo, Density } from './pages';
import type { RichContent } from '../lib/richText';
import { kitPath, sizeOf } from './imageSize.ts';
import siteFile from '../content/settings/site.json' with { type: 'json' };
import bibliographyFile from '../content/pages/bibliography.json' with { type: 'json' };
import notFoundFile from '../content/pages/not-found.json' with { type: 'json' };
import workFile from '../content/work/work.json' with { type: 'json' };
import shopFile from '../content/shop/shop.json' with { type: 'json' };
import stripePrices from './stripe-prices.json' with { type: 'json' };

const { nav: navItems, notebook, tchotchkes, oracle: oracleLines, ...siteFields } = siteFile;

export const site: typeof siteFields & { poBox?: string } = siteFields;
// her PO box as the address lines under her name (Site details, one line each: the box, then the town and zip).
// Every page prints her name above these lines, so a first line that is her name is dropped: she typed it into
// the field once and the postcards page showed "Pearl Monroe" twice (Joe, 2026-12-19).
export const poBoxLines = (s: { name?: string; poBox?: string | null }) => {
  const lines = s.poBox?.split('\n').map((l) => l.trim()).filter(Boolean) ?? [];
  return s.name && lines[0]?.toLowerCase() === s.name.trim().toLowerCase() ? lines.slice(1) : lines;
};
// her social links in the order they show; one she leaves blank in Site details is left out
const socialFields = ['instagram', 'pinterest', 'threads', 'bluesky'] as const;
export const socials = (s: Partial<Record<(typeof socialFields)[number], string>>) =>
  socialFields.filter((key) => s[key]).map((key) => ({ key, href: s[key]! }));
export const nav = navItems;
// the series the home notebook turns through, in her order (Site details); one she has since deleted is left out
export const notebookSeries = () => notebook.map((slug) => series.find((s) => s.slug === slug)).filter((s) => s !== undefined);
// the bows, gems and pearls she ticked for the collage (Site details), by kit name
export const pickedTchotchkes: readonly string[] = tchotchkes;
export const bibliography = bibliographyFile;
export const notFound = notFoundFile;
// each page's optional "Search & sharing" fields (tina/schema.ts `seo`); the notebook pages carry their own
const seoOf = (file: object) => (file as { seo?: Seo }).seo;
export const seo = { home: seoOf(siteFile), work: seoOf(workFile), shop: seoOf(shopFile), bibliography: seoOf(bibliographyFile) };
// how busy each page's margin collage is ("Margin collage" in the editor; usual when empty)
const collageOf = (file: object) => (file as { collage?: Density | null }).collage;
export const collage = { home: collageOf(siteFile), work: collageOf(workFile), shop: collageOf(shopFile), bibliography: collageOf(bibliographyFile) };

export const groups = [
  { id: 'poetry', title: 'poetry' },
  { id: 'photography', title: 'photography' },
  { id: 'art', title: 'collage, drawing and illustration' },
  { id: 'clothing', title: 'upcycled clothing' },
] as const;

export type Series = {
  slug: string; // old Squarespace slug where there was one, so redirects stay 1:1
  title: string;
  group: (typeof groups)[number]['id'];
  note?: string;
  // her artist statement for the series, under its title (rich text, like a notebook page)
  statement?: RichContent | null;
  cover: string;
  images: string[];
  // where to buy or commission work like this, shown on the series page and in its detail view
  shop?: { href: string; label: string };
  // its page in the home notebook: how it's laid out, and the pictures on the left-hand page
  notebook?: { layout?: string | null; beside?: (string | null)[] | null } | null;
  // text a visitor makes their own blackout poem from, above the tiles
  blackout?: string;
  // the words in a picture of words (a typed or blackout poem), shown under its tile for screen readers and search
  words?: { image: string; text: string }[];
  // what a picture that isn't words shows, for people who can't see it
  descriptions?: { image: string; text: string }[];
  // her own words about a piece (title, materials, a story), beside it in the detail view
  about?: { image: string; text: string }[];
  // off the site: nothing links to it or lists it, and search engines are told to skip it; its page still opens by its
  // address, for her to build (Joe, DECISIONS.md 2026-12-29)
  hidden?: boolean | null;
};

// allSeries is for building each one's page; everything that shows or links to her work reads `series`
// the editor leaves `images` out of the file once she takes the last picture out
export const withImages = (list: Series[]) => list.map((s) => ({ ...s, images: s.images ?? [] }));
export const allSeries = withImages(workFile.series as Series[]);
export const shownSeries = (list: Series[]) => list.filter((s) => !s.hidden);
export const series = shownSeries(allSeries);
// a picture's own shape, for a frame that shows it whole; one just uploaded has no size until the next build
const ratioOf = (src: string) => { const size = sizeOf(kitPath(src), { required: false }); return size ? size.width / size.height : 0.8; };
export const ratioStyle = (src: string) => `--ratio:${ratioOf(src).toFixed(3)}`;
// how a series' page in the home notebook is laid out (CoverPage, SeriesNotes); prints until she picks one
const notebookLayouts = ['prints', 'full', 'paper', 'spreads', 'closeup'] as const;
export const notebookLayout = (s: Series) => {
  const asked = notebookLayouts.find((l) => l === s.notebook?.layout) ?? 'prints';
  return asked === 'spreads' && widePictures(s).length < 2 ? 'prints' : asked;
};
// the first two pictures as wide as an open sketchbook; two ordinary wide photos would be too tall for one page
export const widePictures = (s: Series) => s.images.filter((src) => { const size = sizeOf(kitPath(src), { required: false }); return size && size.width / size.height >= 1.7; }).slice(0, 2);
// the pictures on its left-hand page: the ones she picked, else the first two that aren't the cover
export const besidePictures = (s: Series) => {
  const picked = s.notebook?.beside?.filter((src): src is string => !!src) ?? [];
  return (picked.length ? picked : s.images.filter((src) => src !== s.cover)).slice(0, 2);
};
// one cover from each series the home notebook leaves out, for its "my work" page
export const restOfWork = () => series.filter((s) => !notebook.includes(s.slug));
// her optional words under each section's title in the contents, by section id
export const sectionNotes: Partial<Record<(typeof groups)[number]['id'], string | null>> = (workFile as { sections?: Record<string, string | null> }).sections ?? {};

// What a screen reader hears for a piece: what it shows (or, for a poem, its words), then where it sits in its series.
// On the series page a poem's words follow its picture as text, so there it says so instead of reading them twice.
export const altFor = (s: Series, src: string, { wordsBelow = false } = {}): string => {
  // no "3 of 11": "no one really gives a fuck about that" (Joe, DECISIONS.md 2026-12-17)
  const where = s.title;
  const words = s.words?.find((w) => w.image === src)?.text;
  if (words) return wordsBelow ? `${where}, a poem; its words follow` : `${where}, a poem: ${words.replace(/\s+/g, ' ').trim()}`;
  const shows = s.descriptions?.find((d) => d.image === src)?.text;
  return shows ? `${shows.replace(/\.$/, '')} (${where})` : where;
};

// What the detail view shows beside a piece: its kind of work and series, her words about it, and a poem's words.
// On its own series page the series isn't a link (`linkSeries: false`), and the piece menu has no "see the series".
// a series' shop button (a shoot, a pet portrait), or none: a link she half fills in the editor counts as none, on
// the series page and in the piece menu alike
export const shopLink = (shop?: { href?: string | null; label?: string | null } | null) =>
  shop?.href && shop.label ? { href: shop.href, label: shop.label } : undefined;

export const pieceInfo = (s: Series, src: string, { linkSeries = true } = {}) => ({
  'data-group': groups.find((g) => g.id === s.group)?.title,
  'data-series': linkSeries ? `/work/${s.slug}` : undefined,
  'data-series-title': s.title,
  'data-about': s.about?.find((a) => a.image === src)?.text,
  'data-words': s.words?.find((w) => w.image === src)?.text,
  'data-alt': altFor(s, src, { wordsBelow: true }),
  // the piece menu's way to the shop: the series' own, else the shop to commission one like it
  'data-shop': shopLink(s.shop)?.href ?? commissionHref(),
  'data-shop-label': shopLink(s.shop)?.label ?? 'commission one like it',
});

// search shows about 160 characters; a longer one of her paragraphs is cut at a word, not mid-word, so it can't
// fail the build's description check
export const searchDescription = (text: string) => (text.length <= 160 ? text : `${text.slice(0, 159).replace(/\s+\S*$/, '')}…`);

export type Product = {
  slug: string;
  title: string;
  // a shoot's or commission's, as she types it; a buy now product's comes from its Stripe link (withStripePrices)
  price?: string;
  kind: 'zine' | 'download' | 'commission' | 'shoot' | 'gift card';
  image?: string; // missing = photo needed
  // more of her pictures for this product, shown as small frames under the photo that swap into it
  imageAlt?: string;
  examples?: string[];
  description?: string; // her own words; missing = description needed
  // under "buy now" (Joe, 2026-12-16, "3a"): what the buyer gets, and for a zine (she posts it herself) the shipping
  includes?: string;
  shipping?: string;
  // on its thank-you page, where Stripe sends a buyer after paying: what happens next
  thanks?: string;
  // buy: Stripe; book: a shoot, by the contact page; ask: a commission priced per piece, by the contact page
  action: 'buy' | 'book' | 'ask';
  // the product's Stripe Payment Link; until it's set, the buy button shows but goes nowhere
  checkout?: string;
  // a zine's digital copy: its own Stripe link, what the buyer gets, and its thank-you note
  digital?: { checkout?: string; includes?: string; thanks?: string };
  // off the shop and the home page; the page stays, saying sold out instead of the buy button
  soldOut?: boolean;
  // off the shop and the home page; the page stays as it is
  hidden?: boolean;
  seo?: Seo;
};

// one price, Stripe's: scripts/stripe-prices.mjs reads each Payment Link's price before the build (Joe, 2026-12-16:
// "pull that information from Stripe so it's consolidated so they can't drift"). A link pasted in the editor since the
// last deploy isn't in the file yet, so its page says "price needed" until then.
export type StripeLink = { label: string; price: string; cents: number | null; fields: number; shipping: string[] };
export const stripeLinks: Record<string, StripeLink> = stripePrices;
export const priceFromStripe = (url?: string) => (url ? stripeLinks[url]?.label : undefined);
export const withStripePrices = <T extends Pick<Product, 'action' | 'checkout' | 'price'>>(list: T[]) =>
  list.map((p) => (p.action === 'buy' ? { ...p, price: priceFromStripe(p.checkout) } : p));
export const products = withStripePrices(shopFile.products as Product[]);
// what the shop, the home page's shelf and a product page's "more" row show
export const listed = (p: Product) => !p.soldOut && !p.hidden;
// the shop's two shelves: things (to buy, or to ask about) and shoots
// "commission one like it" (the piece menu): her custom commission's page while it's in the shop, else the shop
const commissionHref = () => (products.some((p) => p.slug === 'custom-commission' && listed(p)) ? '/shop/custom-commission' : '/shop');
export const shelfOf = (p: Product) => (p.action === 'book' ? 'book' : 'buy');
// her pick for the home notebook's "New in the shop" page (Site details): none when unset, sold out, hidden or without a photo
export const notebookProduct = () => products.find((p) => p.slug === (site as { notebookShop?: string }).notebookShop && listed(p) && p.image);
// the two other things on that page (ShopNotes)
export const notebookExtras = () => products.filter((o) => listed(o) && o.slug !== notebookProduct()?.slug && o.image).slice(0, 2);
// the home page's shop row: a shoot, a commission and things to buy that the notebook's shop page doesn't already show
export const shelfProducts = (all: Product[]) => {
  const page = notebookProduct();
  const shown = page ? [page, ...notebookExtras()].map((p) => p.slug) : [];
  const pictured = all.filter((p) => listed(p) && p.image);
  const unseen = pictured.filter((p) => !shown.includes(p.slug));
  // a shop with nothing else in it repeats the notebook's rather than showing an empty row
  const rest = unseen.length ? unseen : pictured;
  const of = (action: Product['action'], n: number) => rest.filter((p) => p.action === action).slice(0, n);
  const [buy = [], ask = []] = [of('buy', 2), of('ask', 1)];
  return [...of('book', 1), ...buy.slice(0, 1), ...ask, ...buy.slice(1)];
};
// what a picture of her art shows, written once on its series (descriptions), for a product page that reuses it
export const shows = (src: string): string | undefined => allSeries.flatMap((s) => s.descriptions ?? []).find((d) => d.image === src)?.text;

// The oracle draw on the home page: a card turns over to one of her collages and one of these lines, which she edits under
// Site details (the first ones word for word from the public-domain books on her syllabus, checked against the Project
// Gutenberg texts, 2026-12-10). A new line in a quote starts a new line of verse.
export const oracle = oracleLines;

// Her Canva collage stickers (transparent PNGs), for the whimsy.
export const stickers = {
  pearl: '/kit/pearl.webp',
  oyster: '/kit/oyster-mark.svg',
  starGold: '/kit/star-gold.webp',
  starChrome: '/kit/star-chrome-black.webp',
  starPink: '/kit/star-pink.webp',
  starSilver: '/kit/star-silver.webp',
  starConfetti: '/kit/stars-confetti.webp',
  pushpin: '/kit/pushpin.webp',
  tape: '/kit/tape-strip.webp',
  tapeGingham: '/kit/tape-gingham.webp',
  tapeVertical: '/kit/tape-vertical.webp',
  envelope: '/kit/envelope.webp',
  camera: '/kit/camera.webp',
};
