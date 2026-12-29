// The fields Pearl edits, one collection per content file in src/content. Kept apart from config.ts so the
// tests can read it without loading the editor (tests/content.spec.mjs).
import type { Collection, TinaField } from 'tinacms';
import workFile from '../src/content/work/work.json' with { type: 'json' };
import shopFile from '../src/content/shop/shop.json' with { type: 'json' };
import { tchotchkes } from '../src/data/tchotchkes';

const text = (name: string, label: string, extra: Partial<TinaField> = {}) =>
  ({ type: 'string', name, label, ...extra }) as TinaField;
const paragraph = (name: string, label: string, extra: Partial<TinaField> = {}) =>
  text(name, label, { ui: { component: 'textarea' }, ...extra });
// A notebook page in one box: she writes it like a document (headings, paragraphs, lists, links), so a page can
// change shape without new fields. Rendered by src/components/RichText.astro.
const insert = {
  name: 'insert',
  label: 'Picture or details from your site',
  fields: [
    text('show', 'Show', {
      required: true,
      options: [
        { value: 'front', label: 'a finished postcard front' },
        { value: 'back', label: 'a finished postcard back' },
        { value: 'address', label: 'your postcard address (from Site details)' },
        { value: 'reach', label: 'your email and social links (from Site details)' },
      ],
    }),
  ],
};
const richPage = (name: string, label: string, description = '') =>
  ({
    type: 'rich-text',
    name,
    label,
    description,
    templates: [insert],
    // in a JSON file Tina defaults to plain Markdown, which reads the embeds as raw HTML
    parser: { type: 'mdx' },
    overrides: { toolbar: ['heading', 'bold', 'italic', 'link', 'ul', 'ol', 'quote', 'embed'], headingLevels: ['h2', 'h3'] },
  }) as TinaField;
// what the site parses every page box with (src/lib/richText.ts)
export const pageField = richPage('page', 'Page');

// One file, opened from the sidebar; she can't delete it or make a second one.
const page = (name: string, label: string, path: string, file: string, url: string, fields: TinaField[]): Collection => ({
  name,
  label,
  path,
  format: 'json',
  match: { include: file },
  ui: { allowedActions: { create: false, delete: false }, router: () => url },
  fields,
});

// A link field takes only a web address (or, where allowed, a page on this site), so a mistyped or pasted
// `javascript:` or bare `instagram.com/...` value is caught in the editor instead of going live as a broken link.
// (Partial<TinaField> is a union that drops a string field's ui.validate, hence the cast)
const link = (name: string, label: string, { prefix = 'https://', sitePath = false } = {}, extra: Partial<TinaField> = {}) =>
  text(name, label, {
    ...extra,
    ui: {
      validate: (v?: string) =>
        !v || v.startsWith(prefix) || (sitePath && /^\/(?!\/)/.test(v))
          ? undefined
          : `Start with ${prefix}${sitePath ? ' or / for a page on this site' : ''}`,
    },
  } as Partial<TinaField>);

// On every page: how busy the collage down its margins is (Scatter.astro); empty is usual.
const collage = text('collage', 'Margin collage', {
  description: 'How many bows, gems and pearls run down this page’s margins. Empty means usual.',
  options: [
    { value: 'usual', label: 'usual' },
    { value: 'light', label: 'light: half as many' },
    { value: 'none', label: 'none' },
  ],
});

// Optional on every page: how it shows in search results and link previews, like Squarespace's SEO tab.
// Layout.astro falls back to the page's own title, first paragraph and drawn share card.
const seo: TinaField = {
  type: 'object',
  name: 'seo',
  label: 'Search & sharing',
  description: 'Optional: how this page shows in Google and when someone shares a link to it. Leave a box empty and the site fills it in from the page.',
  fields: [
    text('title', 'Title', { description: 'In the browser tab and search results.' }),
    paragraph('description', 'Description', { description: 'The line under the title in search results and link previews. About 150 characters; a longer one is cut short.' }),
    { type: 'image', name: 'image', label: 'Share picture', description: 'The picture in link previews. A wide picture works best (1200 × 630).' },
  ],
};

// A sticker on a page's top corner, from her kit (components/CornerSticker.astro places each one)
const cornerSticker = (name: string, label: string) =>
  text(name, label, {
    options: [
      { value: 'gold-star', label: 'gold star' },
      { value: 'big-gold-star', label: 'big gold star' },
      { value: 'pink-star', label: 'pink star' },
      { value: 'oyster', label: 'oyster' },
      { value: 'pearl', label: 'pearl' },
      { value: 'pushpin', label: 'pushpin' },
      { value: 'bow', label: 'red velvet bow' },
    ],
  });
const anchor = text('anchor', 'Link name', {
  description: 'Optional: a word to link straight to this section, such as garden for /about#garden.',
  ui: { validate: (v?: string) => (v && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) ? 'Use lowercase letters, numbers and hyphens' : undefined) },
} as Partial<TinaField>);
// (Tina's editor can't have one field name mean a required field in one layout and an optional one in another)
const pictureAlt = (name: string) => text(name, 'What the picture shows', { required: name === 'pictureAlt', description: 'For people who can’t see it.' });
const cards = (name: string, label: string): TinaField => ({
  type: 'object',
  name,
  label,
  list: true,
  description: 'Index cards under the writing, each with an optional link, such as a video that inspires you.',
  ui: { itemProps: (item: { text?: string }) => ({ label: item?.text }) },
  fields: [paragraph('text', 'Note', { required: true }), text('label', 'Link text'), link('link', 'Link', { sitePath: true })],
});

// A section's row in the editor's list: its layout and its first words, so two of the same layout tell apart.
// Writing arrives as Markdown from the file and as a tree of nodes once she has typed in it.
const words = (value: unknown): string =>
  typeof value === 'string' ? value
  : value && typeof value === 'object'
    ? 'text' in value ? String(value.text) : ((value as { children?: unknown[] }).children ?? []).map(words).join(' ')
    : '';
const row = (label: string, writing: string) => ({
  itemProps: (item: Record<string, unknown>) => {
    const start = words(item?.[writing]).replace(/<[^>]*>|[#*_>\[\]]|\(http[^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    return { label: start ? `${label}: ${start.slice(0, 32)}…` : label };
  },
});

// A page is a list of sections, each a spread of the notebook in one of the layouts Joe designed
// (components/sections). She adds, reorders and deletes them like Squarespace's sections (DECISIONS.md 2026-12-11).
const sections: TinaField = {
  type: 'object',
  name: 'sections',
  label: 'Sections',
  list: true,
  description: 'Each section is a spread of the notebook. Add one with +, drag to change the order, delete from its menu.',
  templates: [
    {
      name: 'writingPicture',
      label: 'Writing and a picture',
      ui: row('Writing and a picture', 'text'),
      fields: [
        richPage('text', 'Writing'),
        { type: 'boolean', name: 'bigFirst', label: 'First paragraph in bigger type' },
        text('paper', 'Paper', { options: [{ value: 'plain', label: 'plain' }, { value: 'graph', label: 'graph paper' }] }),
        cornerSticker('sticker', 'Sticker on the writing page'),
        {
          type: 'image',
          name: 'picture',
          label: 'Picture',
          required: true,
          // the editor previews a section only once its required fields are filled
          description: 'The section shows on the page once it has a picture and what the picture shows.',
        },
        pictureAlt('pictureAlt'),
        text('look', 'How the picture sits', {
          options: [
            { value: 'full', label: 'fills its page' },
            { value: 'taped', label: 'taped on' },
            { value: 'cutout', label: 'a print, with a camera and an envelope' },
          ],
        }),
        text('side', 'Picture on the', { options: ['right', 'left'] }),
        anchor,
      ],
    },
    {
      name: 'twoPages',
      label: 'Two pages of writing',
      ui: row('Two pages of writing', 'left'),
      fields: [richPage('left', 'Left page'), cornerSticker('leftSticker', 'Sticker on the left page'),
        richPage('right', 'Right page'), cornerSticker('rightSticker', 'Sticker on the right page'), anchor],
    },
    {
      name: 'onePage',
      label: 'One page of writing',
      ui: row('One page of writing', 'text'),
      fields: [richPage('text', 'Writing'), cornerSticker('sticker', 'Sticker'), anchor],
    },
    {
      name: 'postcard',
      label: 'Writing on a postcard',
      ui: row('Writing on a postcard', 'text'),
      fields: [
        richPage('text', 'Message', 'On the back of a postcard. Beside it: your name, town and email, from Site details.'),
        { type: 'image', name: 'stamp', label: 'Stamp', description: 'Optional: one of your pictures as the stamp. Without one the stamp box is empty.' },
        anchor,
      ],
    },
    {
      name: 'envelope',
      label: 'Writing and the postcard envelope',
      ui: row('Writing and the postcard envelope', 'text'),
      fields: [
        richPage('text', 'Writing', 'Beside it: your postcard project’s name and prompt, from Site details.'),
        cornerSticker('sticker', 'Sticker on the writing page'),
        anchor,
      ],
    },
    {
      name: 'cards',
      label: 'Index cards',
      ui: row('Index cards', 'left'),
      fields: [
        richPage('left', 'Left page'), cards('leftCards', 'Cards on the left page'), cornerSticker('leftSticker', 'Sticker on the left page'),
        richPage('right', 'Right page'), cards('rightCards', 'Cards on the right page'), cornerSticker('rightSticker', 'Sticker on the right page'),
        { type: 'image', name: 'tapedPicture', label: 'Picture', description: 'Optional: taped under the right page’s cards.' },
        pictureAlt('tapedPictureAlt'),
        anchor,
      ],
    },
    {
      name: 'clippings',
      label: 'In the papers',
      ui: row('In the papers', 'text'),
      fields: [
        richPage('text', 'Writing', 'Above the clippings, such as a heading.'),
        {
          type: 'object',
          name: 'clippings',
          label: 'Articles',
          list: true,
          description: 'Each one a newspaper clipping taped to the page, saying it features you.',
          ui: { itemProps: (item: { headline?: string }) => ({ label: item?.headline }) },
          fields: [
            text('outlet', 'Paper or site', { required: true }),
            text('date', 'Date', { description: 'As you want it shown, such as May 14, 2024.' }),
            text('headline', 'Headline', { required: true }),
            link('link', 'Link to the article', {}, { required: true }),
            paragraph('quote', 'Your words from it', { description: 'Quoted exactly, in quotation marks. Shown with your name under it.' }),
          ],
        },
        anchor,
      ],
    },
    {
      name: 'stickers',
      label: 'Row of stickers',
      fields: [
        text('strip', 'Stickers', {
          required: true,
          options: [
            { value: 'confetti', label: 'pearls, a chrome star and confetti stars' },
            { value: 'tape', label: 'pearls, tape, a chrome star and a pink star' },
          ],
        }),
      ],
    },
  ],
};

// the addresses the site's own pages already use; a new page named like one gets -page on the end
const reserved = new Set(['index', 'work', 'shop', 'bibliography', '404', 'admin', 'og', 'kit', 'fonts', 'tina-island', 'robots', 'sitemap']);
export const pageSlug = (title = '') => {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'page';
  return reserved.has(slug) ? `${slug}-page` : slug;
};

// About, contact, postcards and any page she adds: each a file in src/content/pages named for its address.
const pages: Collection = {
  name: 'pages',
  label: 'Pages',
  path: 'src/content/pages',
  format: 'json',
  match: { exclude: '{bibliography,not-found}' },
  ui: {
    // a page in a folder would get no address of its own (src/data/pages.ts reads the folder's top level)
    allowedActions: { createNestedFolder: false },
    router: ({ document }) => `/${document._sys.filename}`,
    // its address comes from its first title and stays, so links to it keep working when she renames it
    filename: {
      readonly: true,
      description: 'The end of the page’s address, made from its title.',
      slugify: (values: { title?: string }) => pageSlug(values.title),
    },
  },
  fields: [
    text('title', 'Page title', { required: true, isTitle: true, description: 'Stamped at the top of the page, and in the browser tab.' }),
    { type: 'boolean', name: 'stickerSheet', label: 'Sticker sheet', description: 'A sheet of jewels visitors can peel off and stick on the page.' },
    sections,
    collage,
    seo,
  ],
};

// One piece on the home desk (Desk.astro): where it lies and what it is stay in the design; she sets what it says,
// where it goes and, for a photo, the picture
const deskPiece = (name: string, label: string, photo = false): TinaField => ({
  type: 'object',
  name,
  label,
  fields: [
    text('label', 'Shown as', { required: true, description: 'The typed label under it.' }),
    link('href', 'Goes to', { sitePath: true }, { required: true, description: 'e.g. /work/collages, /about or /shop' }),
    ...(photo ? [{ type: 'image', name: 'picture', label: 'Picture', required: true } as TinaField] : []),
  ],
});

const site = page('site', 'Site details', 'src/content/settings', 'site', '/', [
  text('name', 'Name', { required: true }),
  paragraph('tagline', 'Tagline'),
  text('place', 'Where you are'),
  text('email', 'Email'),
  link('instagram', 'Instagram link'),
  link('pinterest', 'Pinterest link'),
  link('threads', 'Threads link'),
  link('bluesky', 'Bluesky link'),
  paragraph('poBox', 'PO box', { description: 'Where postcards go, the lines under your name: the box, then the town and zip. Until it is filled in, the postcard pages say it is needed.' }),
  text('greeting', 'Greeting', { description: 'Typed on the paper in the typewriter on the home page.' }),
  richPage('homeAbout', 'Home page about note', 'The about page in the home page’s notebook. Its first paragraph is set large.'),
  text('postcardLabel', 'Postcard project name', { description: 'Over the prompt, beside the envelope on the postcards page and on the home page’s postcard.' }),
  text('postcardPrompt', 'Postcard prompt', { description: 'Beside the envelope on the postcards page, and on the home page’s postcard.' }),
  text('homeLine', 'Home page open page', { description: 'Typed out on the notebook’s open page on the home page.' }),
  text('probably', 'Pearl is probably…', {
    list: true,
    description: 'The footer finishes "Pearl is probably" with one of these, a different one on each visit.',
  }),
  {
    type: 'object',
    name: 'desk',
    label: 'Home desk',
    description: 'The pieces round the typewriter at the top of the home page, each a link.',
    fields: [
      deskPiece('scissors', 'Scissors, top left'),
      deskPiece('postcard', 'Postcard, top right'),
      deskPiece('camera', 'Camera, bottom left'),
      deskPiece('photoTopLeft', 'Photo, top left', true),
      deskPiece('photoTopRight', 'Photo, top right', true),
      deskPiece('photoFarLeft', 'Photo, far left', true),
      deskPiece('photoBottomRight', 'Photo, bottom right', true),
      deskPiece('photoFarRight', 'Photo, far right', true),
    ],
  },
  text('fontCredit', 'Font credit', { description: 'In the footer, under where you are.' }),
  { type: 'image', name: 'portrait', label: 'Portrait' },
  { type: 'image', name: 'selfPortrait', label: 'Self-portrait' },
  {
    type: 'object',
    name: 'nav',
    label: 'Menu',
    list: true,
    description: 'Drag to change the order. Each item goes to one of the site’s pages.',
    ui: { itemProps: (item: { label?: string }) => ({ label: item?.label }) },
    fields: [
      text('label', 'Shown as', { required: true }),
      text('href', 'Page', {
        required: true,
        description: 'The end of the page’s address: work, shop or bibliography, or a page from Pages, such as about.',
        ui: { validate: (v?: string) => (v && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) ? 'Use lowercase letters, numbers and hyphens' : undefined) },
      } as Partial<TinaField>),
    ],
  },
  {
    type: 'string',
    name: 'notebook',
    label: 'Home notebook',
    list: true,
    description: 'The series the notebook on the home page turns through, a page each. Drag to change the order.',
    options: workFile.series.map((s) => ({ value: s.slug, label: s.title })),
    ui: { validate: (v?: string[]) => (!v?.filter(Boolean).length ? 'Pick at least one series' : undefined) },
  } as TinaField,
  text('notebookShop', 'New in the shop', {
    description: 'One thing from your shop on the last page of the home notebook, with its photo. Leave it empty for none; a sold out or hidden one is left out.',
    options: shopFile.products.map((p) => ({ value: p.slug, label: p.title })),
  }),
  {
    type: 'string',
    name: 'tchotchkes',
    label: 'Bows, gems and pearls',
    list: true,
    description: 'Which ones the collage uses: down the margins, on the everything board, in the papers and on the sticker sheet.',
    options: Object.values(tchotchkes).flat().map(([value, label]) => ({ value, label })),
    ui: { component: 'checkbox-group', validate: (v?: string[]) => (!v?.length ? 'Tick at least one' : undefined) },
  } as TinaField,
  {
    type: 'object',
    name: 'oracle',
    label: 'Oracle cards',
    list: true,
    description: 'The lines on the oracle cards on the home page; each draw shows one, at random, with a piece of your art.',
    ui: { itemProps: (item: { quote?: string; author?: string }) => ({ label: `${(item?.quote ?? '').slice(0, 40)}… ${item?.author ?? ''}` }) },
    fields: [
      paragraph('quote', 'Line', { required: true, description: 'A new line starts a new line of verse.' }),
      text('author', 'Who said it', { required: true }),
      text('book', 'From', { description: 'Optional: the book. It links to your bibliography.' }),
    ],
  },
  collage,
  seo,
]);


const bibliography = page('bibliography', 'Bibliography', 'src/content/pages', 'bibliography', '/bibliography', [
  text('title', 'Title'),
  {
    type: 'object',
    name: 'books',
    label: 'Books',
    list: true,
    ui: { itemProps: (item: { title?: string }) => ({ label: item?.title }) },
    fields: [
      text('title', 'Title', { required: true }),
      text('author', 'Author', { required: true }),
      link('link', 'Link', {}, { description: 'Optional. Where to read or buy it, such as its Open Library page.' }),
    ],
  },
  collage,
  seo,
]);

// The page someone gets for an address that isn't on the site. The words in {braces} are filled in on the page.
const notFound = page('notFound', 'Page not found', 'src/content/pages', 'not-found', '/404', [
  text('title', 'Title', { required: true }),
  paragraph('lost', 'First line', { required: true, description: '{address} becomes the address they typed.' }),
  paragraph('guess', 'Guess', { required: true, description: 'Shown only when the address is close to a real page, such as a typo. {page} becomes a link to that page.' }),
  paragraph('note', 'Note', { required: true, description: '{probably} becomes one of your “probably” lines from Site details; {front page} becomes the link to the front page.' }),
  text('frontPage', 'Front page link text', { required: true }),
  {
    type: 'object',
    name: 'stickers',
    label: 'Sticker labels',
    fields: [
      text('work', 'My work', { required: true }),
      text('shop', 'The shop', { required: true }),
      text('about', 'About', { required: true }),
      text('postcards', 'Postcards', { required: true }),
      text('pet', 'Pet portraits', { required: true, description: 'This sticker shows your custom pet portrait from the shop, while it’s there.' }),
      text('contact', 'Contact', { required: true }),
    ],
  },
]);

const slugField = text('slug', 'Web address', {
  required: true,
  description: 'The end of the page’s address: lowercase words joined by hyphens. Changing it breaks old links to the page.',
  ui: { validate: (v?: string) => (v && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) ? 'Use lowercase letters, numbers and hyphens' : undefined) },
});

const work = page('work', 'My work', 'src/content/work', 'work', '/work', [
  {
    type: 'object',
    name: 'sections',
    label: 'Contents sections',
    description: 'Optional words under each section’s title in the contents on My work. Leave one empty for none.',
    fields: [
      paragraph('poetry', 'Under “poetry”'),
      paragraph('photography', 'Under “photography”'),
      paragraph('art', 'Under “collage, drawing and illustration”'),
      paragraph('clothing', 'Under “upcycled clothing”'),
    ],
  },
  {
    type: 'object',
    name: 'series',
    label: 'Series',
    list: true,
    description: 'Drag to change the order they appear in.',
    ui: { itemProps: (item: { title?: string; hidden?: boolean }) => ({ label: `${item?.title ?? ''}${item?.hidden ? ' (hidden)' : ''}` }) },
    fields: [
      text('title', 'Title', { required: true }),
      { type: 'boolean', name: 'hidden', label: 'Hide from the site', description: 'On: nothing on the site links to this series and Google is told to leave it out, but its page opens for anyone who has its address (/work/ and its web address below). Off: it joins My work, everything and Google.' },
      slugField,
      text('group', 'Section', {
        required: true,
        options: [
          { value: 'poetry', label: 'poetry' },
          { value: 'photography', label: 'photography' },
          { value: 'art', label: 'collage, drawing and illustration' },
          { value: 'clothing', label: 'upcycled clothing' },
        ],
      }),
      text('note', 'Note', { description: 'Optional, shown under the title.' }),
      richPage('statement', 'Artist statement', 'Optional: a few words or paragraphs about the series, shown under its title.'),
      { type: 'image', name: 'cover', label: 'Cover', required: true },
      {
        type: 'image',
        name: 'images',
        label: 'Pictures',
        list: true,
        ui: {
          validate: (_v: unknown, all: Record<string, any>, meta: { name?: string }) => {
            const s = itemOf<SeriesItem>(all, meta);
            if (s && !s.hidden && !s.images?.length) return 'Add a picture, or turn on Hide from the site until there is one';
            const untold = s ? untoldPictures(s) : [];
            return untold.length ? `Describe each picture under What the pictures show, or type its words under Words in the pictures if it's a poem: ${untold.join(', ')}` : undefined;
          },
        },
      } as TinaField,
      {
        type: 'object',
        name: 'shop',
        label: 'Shop button',
        description: 'Optional: a button to buy or book work like this.',
        fields: [text('label', 'Button text'), link('href', 'Goes to', { sitePath: true }, { description: 'e.g. /shop or /shop/custom-pet-portrait' })],
      },
      {
        type: 'object',
        name: 'notebook',
        label: 'On the home page’s notebook',
        description: 'How its page looks when the notebook on the home page turns to it.',
        fields: [
          text('layout', 'Layout', {
            options: [
              { value: 'prints', label: 'Prints: the cover and two more' },
              { value: 'full', label: 'Full page: the cover fills the right-hand page (upright photos only)' },
              { value: 'paper', label: 'On the paper: a scan or drawing on white, laid straight on the page' },
              { value: 'spreads', label: 'Open sketchbooks: the first two scans of an open book, one above the other' },
              { value: 'closeup', label: 'Close-up: a big cover and one big detail' },
            ],
          }),
          { type: 'image', name: 'beside', label: 'Pictures on the left-hand page', list: true, description: 'One or two of this series’ pictures. Empty uses its first two.' } as TinaField,
        ],
      },
      {
        type: 'object',
        name: 'words',
        label: 'Words in the pictures',
        list: true,
        description: 'For a picture of words (a typed poem, a blackout poem): pick the picture and type its words, so people who can’t see it, and search engines, can read it. The page shows them under the picture.',
        ui: { itemProps: (item: { image?: string }) => ({ label: item?.image?.replace(/^.*\//, '') }) },
        fields: [
          { type: 'image', name: 'image', label: 'Picture', required: true },
          paragraph('text', 'Its words', { required: true, description: 'Line breaks as in the poem; a blank line between stanzas.' }),
        ],
      },
      {
        type: 'object',
        name: 'descriptions',
        label: 'What the pictures show',
        list: true,
        description: 'For each picture that isn’t words: what it shows, in a sentence or two, so people who can’t see it hear it described. A picture with words in it goes under Words in the pictures instead.',
        ui: { itemProps: (item: { image?: string }) => ({ label: item?.image?.replace(/^.*\//, '') }) },
        fields: [
          { type: 'image', name: 'image', label: 'Picture', required: true },
          paragraph('text', 'What it shows', { required: true }),
        ],
      },
      {
        type: 'object',
        name: 'about',
        label: 'About each piece',
        list: true,
        description: 'Optional, in your words: a title, what it’s made of, when, a story. Shown beside the piece when someone opens it.',
        ui: { itemProps: (item: { image?: string }) => ({ label: item?.image?.replace(/^.*\//, '') }) },
        fields: [
          { type: 'image', name: 'image', label: 'Picture', required: true },
          paragraph('text', 'About it', { required: true }),
        ],
      },
      paragraph('blackout', 'Blackout poem text', { description: 'Optional: text visitors black out to make their own poem.' }),
    ],
  },
  collage,
  seo,
]);

// What the editor asks for before a series or the shop can be saved (Joe, DECISIONS.md 2026-12-17: a save of hers is
// never held back by CI for something missing, so the editor asks for it while she's there to fill it in). Each check
// sits on the field that's missing, which keeps Save greyed out until it's filled; a check on a whole list shows its
// message only after Tina has saved.
type SeriesItem = { title?: string; hidden?: boolean; images?: string[]; words?: { image?: string }[]; descriptions?: { image?: string }[] };
type ProductItem = { title?: string; image?: string; imageAlt?: string; action?: string; thanks?: string; digital?: { checkout?: string; thanks?: string } };
const fileName = (src: string) => src.replace(/^.*\//, '');
// pictures in a series with neither their words nor a description; a hidden series can wait until she shows it
export const untoldPictures = (s: SeriesItem) =>
  (s.hidden ? [] : s.images ?? []).filter((src) => src && ![...(s.words ?? []), ...(s.descriptions ?? [])].some((d) => d.image === src)).map(fileName);
// what a product still needs before it can go in the shop
export const productNeeds = (p: ProductItem) => [
  p.image && !p.imageAlt?.trim() && 'what the photo shows',
  p.action === 'buy' && !p.thanks?.trim() && 'the “After they pay” note',
  p.digital?.checkout && !p.digital.thanks?.trim() && 'the digital copy’s “After they pay” note',
].filter((x): x is string => !!x);
// the series or product a field belongs to, from the field's name in the form ("products.3.digital.thanks"); the content
// check that runs a field's own checks has no form, and the nightly tests check the files with the helpers above
const itemOf = <T>(all: Record<string, any>, meta: { name?: string } | undefined): T | undefined => {
  const [list, index] = meta?.name?.split('.') ?? [];
  return all?.[list]?.[Number(index)];
};
const needing = (what: string) => (_v: unknown, all: Record<string, any>, meta: { name?: string }) => {
  const p = itemOf<ProductItem>(all, meta);
  return p && productNeeds(p).includes(what) ? `Needed: ${what}` : undefined;
};

const shop = page('shop', 'Shop', 'src/content/shop', 'shop', '/shop', [
  {
    type: 'object',
    name: 'products',
    label: 'Products',
    list: true,
    description: 'Drag to change the order they appear in.',
    ui: { itemProps: (item: { title?: string; price?: string }) => ({ label: `${item?.title ?? ''} ${item?.price ?? ''}` }) },
    fields: [
      text('title', 'Name', { required: true }),
      slugField,
      text('price', 'Price', { description: 'For shoots and commissions, as buyers see it, e.g. $100 or priced per piece. A "Buy now" price comes from its Stripe Payment Link: to change it, make a new link in Stripe and paste it below.' }),
      text('kind', 'Kind', { required: true, options: ['zine', 'download', 'commission', 'shoot', 'gift card'] }),
      { type: 'image', name: 'image', label: 'Photo' },
      text('imageAlt', 'What the photo shows', { description: 'A sentence for people who can’t see the photo; screen readers read it out.', ui: { validate: needing('what the photo shows') } } as Partial<TinaField>),
      { type: 'image', name: 'examples', label: 'More pictures', list: true, description: 'Optional: more examples, shown as small frames under the photo. Clicking one shows it big.' },
      paragraph('description', 'Description', { required: true }),
      text('includes', 'What you get', { description: 'Under "Buy now", e.g. a printed zine, 24 pages, A6. Until it is filled in, the page says it is needed.' }),
      text('shipping', 'Shipping', { description: 'Under "Buy now", for things you post: the cost, and how soon you send it. Until it is filled in, a zine’s page says it is needed.' }),
      text('action', 'Button', {
        required: true,
        options: [
          { value: 'buy', label: 'Buy now (Stripe)' },
          { value: 'book', label: 'Book a shoot (contact page)' },
          { value: 'ask', label: 'Ask about a commission (contact page)' },
        ],
      }),
      paragraph('thanks', 'After they pay', { description: 'For "Buy now": shown on the thank-you page buyers land on after paying, e.g. when you send it or what to email you.', ui: { component: 'textarea', validate: needing('the “After they pay” note') } } as Partial<TinaField>),
      link('checkout', 'Stripe Payment Link', { prefix: 'https://buy.stripe.com/' }, { description: 'For "Buy now": paste the product’s Payment Link from Stripe.' }),
      {
        type: 'object',
        name: 'digital',
        label: 'Digital copy',
        description: 'Optional, for a zine: a second "Buy digital" button. Its price comes from its own Stripe Payment Link.',
        fields: [
          link('checkout', 'Stripe Payment Link', { prefix: 'https://buy.stripe.com/' }, { description: 'The digital copy’s Payment Link from Stripe.' }),
          text('includes', 'What you get', { description: 'Under "Buy digital", e.g. a PDF of the zine, emailed by me.' }),
          paragraph('thanks', 'After they pay', { description: 'Shown on the digital copy’s thank-you page.', ui: { component: 'textarea', validate: needing('the digital copy’s “After they pay” note') } } as Partial<TinaField>),
        ],
      },
      { type: 'boolean', name: 'soldOut', label: 'Sold out', description: 'Takes it off the shop and the home page. Its page stays up and says sold out, so links to it still work.' },
      { type: 'boolean', name: 'hidden', label: 'Hide from the shop', description: 'Takes it off the shop and the home page. Its page stays up as it is, so links to it still work. Untick to bring it back.' },
      seo,
    ],
  },
  collage,
  seo,
]);

export const collections = [site, pages, bibliography, notFound, work, shop];
