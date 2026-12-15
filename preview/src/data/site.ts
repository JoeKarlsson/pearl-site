// Pearl's content lives in src/content/*.json, which she edits in TinaCMS (tina/config.ts); this file gives it
// types and keeps the parts that are layout, not content (the series groups and the sticker kit).
// Copy in quotes is hers, verbatim (Canva draft and Squarespace, 2026-12-09); a missing field is a fact we don't
// have yet, and the page says it's needed.
import type { Seo } from './pages';
import type { RichContent } from '../lib/richText';
import siteFile from '../content/settings/site.json' with { type: 'json' };
import bibliographyFile from '../content/pages/bibliography.json' with { type: 'json' };
import notFoundFile from '../content/pages/not-found.json' with { type: 'json' };
import workFile from '../content/work/work.json' with { type: 'json' };
import shopFile from '../content/shop/shop.json' with { type: 'json' };

const { nav: navItems, ...siteFields } = siteFile;

export const site: typeof siteFields & { poBox?: string } = siteFields;
// her social links in the order they show; one she leaves blank in Site details is left out
const socialFields = ['instagram', 'pinterest', 'threads', 'bluesky'] as const;
export const socials = (s: Partial<Record<(typeof socialFields)[number], string>>) =>
  socialFields.filter((key) => s[key]).map((key) => ({ key, href: s[key]! }));
export const nav = navItems;
export const bibliography = bibliographyFile;
export const notFound = notFoundFile;
// each page's optional "Search & sharing" fields (tina/schema.ts `seo`); the notebook pages carry their own
const seoOf = (file: object) => (file as { seo?: Seo }).seo;
export const seo = { home: seoOf(siteFile), work: seoOf(workFile), shop: seoOf(shopFile), bibliography: seoOf(bibliographyFile) };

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
  // text a visitor makes their own blackout poem from, above the tiles
  blackout?: string;
  // the words in a picture of words (a typed or blackout poem), shown under its tile for screen readers and search
  words?: { image: string; text: string }[];
  // what a picture that isn't words shows, for people who can't see it
  descriptions?: { image: string; text: string }[];
  // her own words about a piece (title, materials, a story), beside it in the detail view
  about?: { image: string; text: string }[];
};

export const series = workFile.series as Series[];
// her optional words under each section's title in the contents, by section id
export const sectionNotes: Partial<Record<(typeof groups)[number]['id'], string | null>> = (workFile as { sections?: Record<string, string | null> }).sections ?? {};

// What a screen reader hears for a piece: what it shows (or, for a poem, its words), then where it sits in its series.
// On the series page a poem's words follow its picture as text, so there it says so instead of reading them twice.
export const altFor = (s: Series, src: string, { wordsBelow = false } = {}): string => {
  const where = `${s.title}, ${s.images.indexOf(src) + 1} of ${s.images.length}`;
  const words = s.words?.find((w) => w.image === src)?.text;
  if (words) return wordsBelow ? `${where}, a poem; its words follow` : `${where}, a poem: ${words.replace(/\s+/g, ' ').trim()}`;
  const shows = s.descriptions?.find((d) => d.image === src)?.text;
  return shows ? `${shows.replace(/\.$/, '')} (${where})` : where;
};

// What the detail view shows beside a piece: its kind of work and series, her words about it, and a poem's words.
// On its own series page the series isn't a link (`linkSeries: false`), and the piece menu has no "see the series".
export const pieceInfo = (s: Series, src: string, { linkSeries = true } = {}) => ({
  'data-group': groups.find((g) => g.id === s.group)?.title,
  'data-series': linkSeries ? `/work/${s.slug}` : undefined,
  'data-series-title': s.title,
  'data-about': s.about?.find((a) => a.image === src)?.text,
  'data-words': s.words?.find((w) => w.image === src)?.text,
  'data-alt': altFor(s, src, { wordsBelow: true }),
});

export type Product = {
  slug: string;
  title: string;
  price: string;
  kind: 'zine' | 'download' | 'commission' | 'shoot' | 'gift card';
  image?: string; // missing = photo needed
  // more of her pictures for this product, shown as small frames under the photo that swap into it
  imageAlt?: string;
  examples?: string[];
  description?: string; // her own words; missing = description needed
  action: 'buy' | 'book';
  // the product's Stripe Payment Link; until it's set, the buy button shows but goes nowhere
  checkout?: string;
  // off the shop and the home page; the page stays, saying sold out instead of the buy button
  soldOut?: boolean;
  // off the shop and the home page; the page stays as it is
  hidden?: boolean;
};

export const products = shopFile.products as Product[];
// what the shop, the home page's shelf and a product page's "more" row show
export const listed = (p: Product) => !p.soldOut && !p.hidden;
// what a picture of her art shows, written once on its series (descriptions), for a product page that reuses it
export const shows = (src: string): string | undefined => series.flatMap((s) => s.descriptions ?? []).find((d) => d.image === src)?.text;

// The oracle draw on the home page: a card turns over to one of her collages and one of these lines, word for
// word from the public-domain books on her syllabus (checked against the Project Gutenberg texts, 2026-12-10).
// Each is [quote, author, book]; a new line starts a new line of verse.
export const oracle = {
  quotes: [
    ['Trust thyself: every heart vibrates to that iron string.', 'Ralph Waldo Emerson', 'Self-Reliance'],
    ['Nothing is at last sacred but the integrity of your own mind.', 'Ralph Waldo Emerson', 'Self-Reliance'],
    ['Insist on yourself; never imitate.', 'Ralph Waldo Emerson', 'Self-Reliance'],
    ['To be great is to be misunderstood.', 'Ralph Waldo Emerson', 'Self-Reliance'],
    ['I celebrate myself, and sing myself,\nAnd what I assume you shall assume,', 'Walt Whitman', 'Leaves of Grass'],
    ['Do I contradict myself?\nVery well then I contradict myself,\n(I am large, I contain multitudes.)', 'Walt Whitman', 'Leaves of Grass'],
    ['I loafe and invite my soul,\nI lean and loafe at my ease observing a spear of summer grass.', 'Walt Whitman', 'Leaves of Grass'],
    ['I am the poet of the Body and I am the poet of the Soul,', 'Walt Whitman', 'Leaves of Grass'],
    ['I sound my barbaric yawp over the roofs of the world.', 'Walt Whitman', 'Leaves of Grass'],
    ['\u2026she was becoming herself and daily casting aside that fictitious self which we assume like a garment with which to appear before the world.', 'Kate Chopin', 'The Awakening'],
    ['The voice of the sea is seductive; never ceasing, whispering, clamoring, murmuring, inviting the soul to wander for a spell in abysses of solitude; to lose itself in mazes of inward contemplation.', 'Kate Chopin', 'The Awakening'],
    ['The brave soul. The soul that dares and defies.', 'Kate Chopin', 'The Awakening'],
    ['I would give up the unessential; I would give my money, I would give my life for my children; but I wouldn\u2019t give myself.', 'Kate Chopin', 'The Awakening'],
    ["One cannot think well, love well, sleep well, if one has not dined well.", "Virginia Woolf", "A Room of One's Own"],
    ["So long as you write what you wish to write, that is all that matters; and whether it matters for ages or only for hours, nobody can say.", "Virginia Woolf", "A Room of One's Own"],
    ["Intellectual freedom depends upon material things.", "Virginia Woolf", "A Room of One's Own"],
    ["For we think back through our mothers if we are women.", "Virginia Woolf", "A Room of One's Own"],
    ["Nothing can bring you peace but yourself.", "Ralph Waldo Emerson", "Self-Reliance"],
    ["What I must do is all that concerns me, not what the people think.", "Ralph Waldo Emerson", "Self-Reliance"],
    ["I must be myself. I cannot break myself any longer for you, or you.", "Ralph Waldo Emerson", "Self-Reliance"],
    ["We but half express ourselves, and are ashamed of that divine idea which each of us represents.", "Ralph Waldo Emerson", "Self-Reliance"],
    ["I exist as I am, that is enough,\nIf no other in the world be aware I sit content,\nAnd if each and all be aware I sit content.", "Walt Whitman", "Leaves of Grass"],
    ["I am larger, better than I thought,\nI did not know I held so much goodness.", "Walt Whitman", "Leaves of Grass"],
    ["Afoot and light-hearted I take to the open road,\nHealthy, free, the world before me,\nThe long brown path before me leading wherever I choose.", "Walt Whitman", "Leaves of Grass"],
    ["If any thing is sacred the human body is sacred,", "Walt Whitman", "Leaves of Grass"],
    ["Now I see the secret of the making of the best persons,\nIt is to grow in the open air and to eat and sleep with the earth.", "Walt Whitman", "Leaves of Grass"],
    ["As she swam she seemed to be reaching out for the unlimited in which to lose herself.", "Kate Chopin", "The Awakening"],
    ["The voice of the sea speaks to the soul. The touch of the sea is sensuous, enfolding the body in its soft, close embrace.", "Kate Chopin", "The Awakening"],
    ["She wanted to swim far out, where no woman had swum before.", "Kate Chopin", "The Awakening"],
    ["She began to do as she liked and to feel as she liked.", "Kate Chopin", "The Awakening"],
    ["The bird that would soar above the level plain of tradition and prejudice must have strong wings.", "Kate Chopin", "The Awakening"],
  ],
};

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
