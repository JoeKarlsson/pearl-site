// Pearl's real content, shared by every direction. Copy in quotes is hers, verbatim
// (Canva draft and Squarespace, 2026-12-09); `needed` marks facts we don't have yet.

const range = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `/kit/${prefix}-${i + 1}.jpg`);

export const site = {
  name: 'Pearl Monroe',
  tagline: 'my work focuses on magical thinking, literacy, creative alchemy, and the erotic underworld.',
  place: 'Saint Paul, Minnesota',
  email: 'hellopearlmonroe@gmail.com',
  instagram: 'https://www.instagram.com/languageofpearls/',
  pinterest: 'https://www.pinterest.com/languageofpearls/',
  poBox: null as string | null, // needed
  // the footer's "Pearl is probably ... right now": one of these, a different one on each visit. Hers to change.
  probably: [
    'making a blackout poem', 'writing a postcard', 'at the thrift store', 'reading a book', 'sewing a patch on a jacket',
    'waiting on a roll of film', 'gluing a pearl onto something', 'following a curiosity', 'being a gemini',
    'writing a poem', 'eating', 'cooking a soup', 'painting',
  ],
  portrait: '/kit/pearl-portrait-apple.jpg',
  selfPortrait: '/kit/pearl-selfportrait-camera.jpg',
};

export const nav = [
  { href: 'about', label: 'about' },
  { href: 'work', label: 'my work' },
  { href: 'shop', label: 'shop' },
  { href: 'postcards', label: 'postcards' },
  { href: 'bibliography', label: 'bibliography' },
  { href: 'contact', label: 'contact' },
];

export const about = {
  hello: "Hi! I'm Pearl.",
  intro: "I'm an artist working in Saint Paul, Minnesota. I'm non-binary, a gemini, and...",
  story:
    "I've transformed many times- from a shy teenager that loved to read, to a high school English teacher at the public school that I attended, to a divorcee, and now I am stepping into my role as a creatrix- someone that uses creativity to bring my life meaning.",
  beliefs: [
    'I believe in the power of writing and reading.',
    'I believe photography is a powerful tool for self love and manifestation.',
    'I believe art making and the creative process brings us closer to ourselves and helps us to make sense of our lives.',
  ],
  now: 'currently, I am building a postcard art project and self publishing practice, shooting portraits, and happy to take photography clients, digital illustration and upcycled clothing commissions.',
  soldAt:
    'My work has been sold at the Weisman Art Museum, Franconia Sculpture Garden, and the Rochester Art Center, along with local boutiques.',
  themes:
    "I'm a gemini, and I can't choose one medium to work in. I love to follow my curiosities, but my work usually centers on themes of magical thinking, self expression, literacy, femininity, queerness, an emphasis on analog crafting, and the uses of the erotic.",
};

export const contact = {
  // Her Canva sentence is cut off after "I can ship with"; we stop before it.
  offer:
    "I would love to photograph you if you're local to Minnesota. I can draw digital illustrations for just about anyone or anything.",
  clothing: 'custom clothing ships within the US.',
};

export type Series = {
  slug: string; // old Squarespace slug where there was one, so redirects stay 1:1
  title: string;
  group: 'poetry' | 'photography' | 'art' | 'clothing';
  note?: string;
  cover: string;
  images: string[];
  // where to buy or commission work like this, shown on the series page and in its detail view
  shop?: { href: string; label: string };
  // text a visitor makes their own blackout poem from, above the tiles
  blackout?: string;
};

export const series: Series[] = [
  { slug: 'dirty-kiss', title: 'dirty kiss', group: 'poetry', note: 'collected poems', cover: '/kit/dirty-kiss-1.jpg', images: range('dirty-kiss', 7) },
  { slug: 'blackout-poems', title: 'blackout poems', group: 'poetry', cover: '/kit/self-shelf-8.jpg', blackout: about.story, images: [...range('blackout-poems', 10), '/kit/self-shelf-4.jpg', '/kit/self-shelf-6.jpg', '/kit/self-shelf-8.jpg'] },
  { slug: 'portraits', title: 'portraits', group: 'photography', cover: '/kit/portraits-5.jpg', images: range('portraits', 10), shop: { href: '/shop#shoots', label: 'book a shoot' } },
  { slug: 'film-photos', title: 'black and white film photos from 2019-2022', group: 'photography', cover: '/kit/film-photos-4.jpg', images: range('film-photos', 10), shop: { href: '/shop#shoots', label: 'book a shoot' } },
  { slug: 'color-film', title: 'color film', group: 'photography', cover: '/kit/film-ferris-wheel.jpg', images: ['/kit/film-ferris-wheel.jpg', '/kit/film-cheese-curds.jpg', '/kit/film-crop-art-show.jpg', '/kit/film-state-fair.jpg'], shop: { href: '/shop#shoots', label: 'book a shoot' } },
  { slug: 'collages', title: 'collages', group: 'art', cover: '/kit/collages-1.jpg', images: [...range('collages', 10), '/kit/collage-flower-bw.webp'] },
  { slug: 'digital-illustrations', title: 'digital illustrations', group: 'art', cover: '/kit/digital-illustrations-3.jpg', images: [...range('digital-illustrations', 10), '/kit/illustration-pug.jpg'], shop: { href: '/shop/custom-pet-portrait', label: 'order a custom pet portrait' } },
  { slug: 'sketchbook', title: 'sketchbook', group: 'art', cover: '/kit/sketchbook-red-figure.jpg', images: ['/kit/sketchbook-red-figure.jpg', ...range('sketchbook', 10)] },
  { slug: 'self-shelf', title: 'self/shelf exhibit', group: 'art', cover: '/kit/self-shelf-1.jpg', images: ['/kit/self-shelf-1.jpg', '/kit/self-shelf-2.jpg', '/kit/self-shelf-3.jpg', '/kit/self-shelf-5.jpg', '/kit/self-shelf-7.jpg', '/kit/self-shelf-9.jpg', '/kit/self-shelf-10.jpg'] },
  { slug: 'large-works', title: 'larger pieces', group: 'art', cover: '/kit/large-works-2.jpg', images: range('large-works', 2) },
  { slug: 'upcycled', title: 'upcycled clothing', group: 'clothing', cover: '/kit/upcycled-bow-jacket.jpg', images: ['/kit/upcycled-bow-jacket.jpg', ...range('upcycled', 10)] },
];

export const groups = [
  { id: 'poetry', title: 'poetry' },
  { id: 'photography', title: 'photography' },
  { id: 'art', title: 'collage, drawing and illustration' },
  { id: 'clothing', title: 'upcycled clothing' },
] as const;

export type Product = {
  slug: string;
  title: string;
  price: string;
  kind: 'zine' | 'download' | 'commission' | 'shoot' | 'gift card';
  image: string | null; // null = photo needed
  // Pearl's own words where she wrote some; null = description needed.
  description: string | null;
  action: 'buy' | 'book';
  // the product's Stripe Payment Link; until it's set, the buy button shows but goes nowhere
  checkout?: string;
};

export const products: Product[] = [
  { slug: 'and-still-we-bloom-zine', title: '"and still, we bloom" zine', price: '$5', kind: 'zine', image: '/kit/product-zine-and-still-we-bloom.jpg', description: 'A tiny zine reflecting on the inspiration of flowers in the face of hardship.', action: 'buy' },
  { slug: 'moon-mixologies-zine', title: 'moon mixologies zine, color version', price: '$10', kind: 'zine', image: '/kit/product-zine-moon-mixologies.jpg', description: null, action: 'buy' },
  { slug: 'sweater-kit', title: 'sweater kit / digital download only', price: '$5', kind: 'download', image: '/kit/product-sweater-kit.jpg', description: null, action: 'buy' },
  { slug: 'custom-pet-portrait', title: 'custom pet portrait', price: '$20', kind: 'commission', image: '/kit/product-pet-portrait.jpg', description: null, action: 'buy' },
  { slug: 'dreamy-headshots', title: 'dreamy headshots', price: '$100', kind: 'shoot', image: '/kit/product-headshots.jpg', description: null, action: 'book' },
  { slug: 'artist-at-work-portraits', title: 'artist at work portraits', price: '$200', kind: 'shoot', image: '/kit/product-artist-at-work.jpg', description: null, action: 'book' },
  { slug: 'boudoir-portraits', title: 'boudoir portraits', price: '$200', kind: 'shoot', image: '/kit/product-boudoir.jpg', description: null, action: 'book' },
  { slug: 'gift-card', title: 'gift card', price: 'from $25', kind: 'gift card', image: '/kit/product-gift-card.jpg', description: null, action: 'buy' },
];

// each book links to its Open Library page (free to borrow, with places to buy). Living Like Weasels
// is an essay, linked to the collection it's in, Teaching a Stone to Talk.
export const bibliography = {
  title: 'syllabus for selfhood',
  books: [
    ['Self-Reliance', 'Ralph Waldo Emerson', 'https://openlibrary.org/works/OL62189W'],
    ["A Room of One's Own", 'Virginia Woolf', 'https://openlibrary.org/works/OL39379W'],
    ['Living Like Weasels', 'Annie Dillard', 'https://openlibrary.org/works/OL14857923W'],
    ['Their Eyes Were Watching God', 'Zora Neale Hurston', 'https://openlibrary.org/works/OL27778127W'],
    ['The Awakening', 'Kate Chopin', 'https://openlibrary.org/works/OL65430W'],
    ['Just Kids', 'Patti Smith', 'https://openlibrary.org/works/OL15474046W'],
    ['Leaves of Grass', 'Walt Whitman', 'https://openlibrary.org/works/OL16333W'],
    ['The Stranger', 'Albert Camus', 'https://openlibrary.org/works/OL1230613W'],
    ['Sister Outsider', 'Audre Lorde', 'https://openlibrary.org/works/OL2191789W'],
    ['All About Love', 'bell hooks', 'https://openlibrary.org/works/OL31111W'],
    ['Pleasure Activism', 'adrienne maree brown', 'https://openlibrary.org/works/OL20159876W'],
    ['When God Was a Woman', 'Merlin Stone', 'https://openlibrary.org/works/OL4477500W'],
    ['Women Who Run with the Wolves: Myths and Stories of the Wild Woman Archetype', 'Clarissa Pinkola Estés', 'https://openlibrary.org/works/OL2960639W'],
    ['The Second Sex', 'Simone de Beauvoir', 'https://openlibrary.org/works/OL767941W'],
    ['The New Jim Crow', 'Michelle Alexander', 'https://openlibrary.org/works/OL13826369W'],
    ['The Fire This Time', 'James Baldwin', 'https://openlibrary.org/works/OL2683364W'],
    ['Braiding Sweetgrass', 'Robin Wall Kimmerer', 'https://openlibrary.org/works/OL16819897W'],
    ["The Artist's Way", 'Julia Cameron', 'https://openlibrary.org/works/OL14856321W'],
  ] as [string, string, string][],
};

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

export const postcards = {
  intro: [
    'Do you remember Postsecret? I spent many hours in highschool and college looking at the secrets that were sent in by mail. There was something magical about seeing the work of people- their deep secrets- sent without an envelope to a stranger.',
    'During COVID, when I was seeking more connection and less phone time, I joined a postcard club on Facebook. We made sets of art postcards and sent them out to each other. I would receive art to my mailbox- so many mediums and ideas being worked on. It felt like a grounding kind of magic. Here we are- separate- but present- creative- connected.',
    "I have this idea that I can't let go of that combines these- a veritable paper quilt of many small art pieces- weathered by the processing of the post. An easy art prompt where you send out your intention and can be a part of a collective of artists yearning for expression and reflecting on a theme.",
    'This idea is still blooming, but I would love to welcome you to participate.',
  ],
  label: 'art/wish',
  prompt: 'PROMPT ONE: What are you yearning for in the New Year?',
  front: [
    'Postcards are measured 4x6 inches.',
    'Create a piece of art about what your heart wants in 2027. Make it a wish- a feeling- use whatever medium or combination of things that feels good to you.',
    'My advice: make sure the art can get processed in the mail- it needs to be relatively flat and secure so that parts are not lost in processing.',
  ],
  template: 'https://postalmuseum.si.edu/make-your-own-postcard',
  ideas: 'collage / poetry / drawing / painting / a printed photo / a block print / etc.',
  back: ['Address and stamp the card.', 'You will send your art/wish to me!'],
  credit: 'If you want your name connected to the art in future sharings, please feel free to share your name and where people can find your work.',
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
