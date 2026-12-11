// The fields Pearl edits, one collection per content file in src/content. Kept apart from config.ts so the
// tests can read it without loading the editor (tests/content.spec.mjs).
import type { Collection, TinaField } from 'tinacms';

const text = (name: string, label: string, extra: Partial<TinaField> = {}) =>
  ({ type: 'string', name, label, ...extra }) as TinaField;
const paragraph = (name: string, label: string, extra: Partial<TinaField> = {}) =>
  text(name, label, { ui: { component: 'textarea' }, ...extra });
// A whole notebook page in one box: she writes it like a document (headings, paragraphs, lists, links), so a
// page can change shape without new fields. Rendered by src/components/RichText.astro.
const pageTemplates = {
  postcard: {
    name: 'postcard',
    label: 'Postcard picture or address',
    fields: [
      text('show', 'Show', {
        required: true,
        options: [
          { value: 'front', label: 'a finished front' },
          { value: 'back', label: 'a finished back' },
          { value: 'address', label: 'your postcard address (from Site details)' },
        ],
      }),
    ],
  },
};
const richPage = (name: string, label: string, description: string, templates: (keyof typeof pageTemplates)[] = []) =>
  ({
    type: 'rich-text',
    name,
    label,
    description,
    templates: templates.map((t) => pageTemplates[t]),
    // in a JSON file Tina defaults to plain Markdown, which reads the postcard embeds as raw HTML
    parser: { type: 'mdx' },
    overrides: { toolbar: ['heading', 'bold', 'italic', 'link', 'ul', 'ol', 'quote', ...(templates.length ? ['embed' as const] : [])], headingLevels: ['h2', 'h3'] },
  }) as TinaField;
// what the site parses every page box with (src/lib/richText.ts): any page's embeds
export const pageField = richPage('page', 'Page', '', ['postcard']);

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

const site = page('site', 'Site details', 'src/content/settings', 'site', '/', [
  text('name', 'Name', { required: true }),
  paragraph('tagline', 'Tagline'),
  text('place', 'Where you are'),
  text('email', 'Email'),
  link('instagram', 'Instagram link'),
  link('pinterest', 'Pinterest link'),
  text('poBox', 'PO box', { description: 'Where postcards go. Until it is filled in, the postcard pages say it is needed.' }),
  text('greeting', 'Greeting', { description: 'Typed on the paper in the typewriter on the home page.' }),
  richPage('homeAbout', 'Home page about note', 'The about page in the home page’s notebook. Its first paragraph is set large.'),
  text('homeLine', 'Home page open page', { description: 'Typed out on the notebook’s open page on the home page.' }),
  text('probably', 'Pearl is probably…', {
    list: true,
    description: 'The footer finishes "Pearl is probably" with one of these, a different one on each visit.',
  }),
  { type: 'image', name: 'portrait', label: 'Portrait (about page)' },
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
      text('href', 'Page', { required: true, options: ['about', 'work', 'shop', 'postcards', 'bibliography', 'contact'] }),
    ],
  },
]);

const about = page('about', 'About page', 'src/content/pages', 'about', '/about', [
  richPage('firstPage', 'First page', 'Beside your portrait. Its first paragraph is set large.'),
  richPage('secondPage', 'Second page', 'Beside the sketchbook picture.'),
  {
    type: 'object',
    name: 'garden',
    label: 'Digital garden (last spread)',
    fields: [
      text('title', 'Title'),
      text('subtitle', 'Subtitle'),
      {
        type: 'object',
        name: 'notes',
        label: 'Notes',
        list: true,
        description: 'Each note is an index card with a link under it, such as a video that inspires you.',
        ui: { itemProps: (item: { text?: string }) => ({ label: item?.text }) },
        fields: [paragraph('text', 'Note', { required: true }), text('label', 'Link text', { required: true }), text('link', 'Link', { required: true })],
      },
      text('poemsTitle', 'Poems heading'),
      {
        type: 'object',
        name: 'poems',
        label: 'Poems',
        list: true,
        ui: { itemProps: (item: { title?: string }) => ({ label: item?.title }) },
        fields: [text('title', 'Title', { required: true }), text('by', 'Poet', { required: true }), text('link', 'Link', { required: true })],
      },
      {
        type: 'object',
        name: 'readings',
        label: 'Readings',
        list: true,
        description: 'Cards under the poems, each with a link to a reading.',
        ui: { itemProps: (item: { text?: string }) => ({ label: item?.text }) },
        fields: [paragraph('text', 'Note', { required: true }), text('label', 'Link text', { required: true }), text('link', 'Link', { required: true })],
      },
      { type: 'image', name: 'picture', label: 'Picture' },
      text('pictureAlt', 'What the picture shows', { description: 'For people who can’t see it.' }),
    ],
  },
]);

const contact = page('contact', 'Contact page', 'src/content/pages', 'contact', '/contact', [
  richPage('firstPage', 'First page', 'Above your email and links. Its first paragraph is set large.'),
  richPage('secondPage', 'Last page', 'The page under the first one.'),
]);

const postcards = page('postcards', 'Postcards page', 'src/content/pages', 'postcards', '/postcards', [
  richPage('firstPage', 'First page', 'Under the page title.'),
  text('label', 'Project name', { description: 'Over the prompt, here and on the home page’s postcard.' }),
  text('prompt', 'Prompt', { description: 'Beside the envelope, and on the home page’s postcard.' }),
  richPage('thirdPage', 'Third page', 'Add a postcard picture from the Embed menu.', ['postcard']),
  richPage('fourthPage', 'Fourth page', 'Add a postcard picture or your postcard address from the Embed menu.', ['postcard']),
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
    name: 'series',
    label: 'Series',
    list: true,
    description: 'Drag to change the order they appear in.',
    ui: { itemProps: (item: { title?: string }) => ({ label: item?.title }) },
    fields: [
      text('title', 'Title', { required: true }),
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
      { type: 'image', name: 'cover', label: 'Cover', required: true },
      { type: 'image', name: 'images', label: 'Pictures', list: true },
      {
        type: 'object',
        name: 'shop',
        label: 'Shop button',
        description: 'Optional: a button to buy or book work like this.',
        fields: [text('label', 'Button text'), link('href', 'Goes to', { sitePath: true }, { description: 'e.g. /shop or /shop/custom-pet-portrait' })],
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
      paragraph('blackout', 'Blackout poem text', { description: 'Optional: text visitors black out to make their own poem.' }),
    ],
  },
]);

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
      text('price', 'Price', { required: true, description: 'As buyers see it, e.g. $5 or from $25.' }),
      text('kind', 'Kind', { required: true, options: ['zine', 'download', 'commission', 'shoot', 'gift card'] }),
      { type: 'image', name: 'image', label: 'Photo' },
      { type: 'image', name: 'examples', label: 'More pictures', list: true, description: 'Optional: more examples, shown as small frames under the photo. Clicking one shows it big.' },
      paragraph('description', 'Description'),
      text('action', 'Button', {
        required: true,
        options: [
          { value: 'buy', label: 'Buy now (Stripe)' },
          { value: 'book', label: 'Book a shoot (contact page)' },
        ],
      }),
      link('checkout', 'Stripe Payment Link', { prefix: 'https://buy.stripe.com/' }, { description: 'For "Buy now": paste the product’s Payment Link from Stripe.' }),
    ],
  },
]);

export const collections = [site, about, contact, postcards, bibliography, notFound, work, shop];
