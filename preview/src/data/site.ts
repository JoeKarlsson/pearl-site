// Pearl's content lives in src/content/*.json, which she edits in TinaCMS (tina/config.ts); this file gives it
// types and keeps the parts that are layout, not content (the series groups and the sticker kit).
// Copy in quotes is hers, verbatim (Canva draft and Squarespace, 2026-12-09); a missing field is a fact we don't
// have yet, and the page says it's needed.
import siteFile from '../content/settings/site.json';
import aboutFile from '../content/pages/about.json';
import contactFile from '../content/pages/contact.json';
import postcardsFile from '../content/pages/postcards.json';
import bibliographyFile from '../content/pages/bibliography.json';
import workFile from '../content/work/work.json';
import shopFile from '../content/shop/shop.json';

const { nav: navItems, ...siteFields } = siteFile;

export const site: typeof siteFields & { poBox?: string } = siteFields;
export const nav = navItems;
export const about = aboutFile;
export const contact = contactFile;
export const postcards = postcardsFile;
export const bibliography = bibliographyFile;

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
  cover: string;
  images: string[];
  // where to buy or commission work like this, shown on the series page and in its detail view
  shop?: { href: string; label: string };
  // text a visitor makes their own blackout poem from, above the tiles
  blackout?: string;
};

export const series = workFile.series as Series[];

export type Product = {
  slug: string;
  title: string;
  price: string;
  kind: 'zine' | 'download' | 'commission' | 'shoot' | 'gift card';
  image?: string; // missing = photo needed
  description?: string; // her own words; missing = description needed
  action: 'buy' | 'book';
  // the product's Stripe Payment Link; until it's set, the buy button shows but goes nowhere
  checkout?: string;
};

export const products = shopFile.products as Product[];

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
  ],
};

// Her Canva collage stickers (transparent PNGs), for the whimsy.
export const stickers = {
  pearl: '/kit/pearl.webp',
  oyster: '/kit/oyster.webp',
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
