// Which share cards the site needs, from her content: [file name, title on the slip, picture, blob shape]. The file
// name is the page path with / as -, as ogName in components/Layout.astro reads it. scripts/og-cards.mjs draws them.

// the pages Joe drew cards for: their own picture and shape
const drawn = (site) => ({
  about: [site.selfPortrait, 'blob-07'],
  postcards: ['/kit/ref/postcard-back-1.webp', null],
  contact: [site.selfPortrait, 'blob-37'],
  privacy: ['/kit/ref/postcard-back-1.webp', null],
});
const shapes = ['blob-35', 'blob-07', 'blob-28', 'blob-25', 'blob-16', 'blob-37'];

// notebook: her notebook pages ({ slug, title, sections }) that have no share picture of their own
export function cardList({ site, series, products, bibliography, notFound, notebook }) {
  // the first picture on the page, for the card of a page she added
  const firstPicture = (p) => p.sections?.find((s) => s.picture)?.picture ?? site.portrait;
  return [
    ['home', site.greeting, site.portrait, 'blob-35'],
    // the first series, not one by name: she can delete any of them in the editor
    ['work', 'my work', series[0].cover, 'blob-28'],
    ...series.map((s, i) => [`work-${s.slug}`, s.title, s.cover, shapes[i % shapes.length]]),
    ['work-everything', 'everything', series.at(-1).cover, 'blob-16'],
    ['shop', 'shop', products[0].image, 'blob-25'],
    ...products.map((p, i) => [`shop-${p.slug}`, p.title, p.image ?? site.portrait, shapes[(i + 2) % shapes.length]]),
    ['bibliography', bibliography.title, site.selfPortrait, 'blob-16'],
    // the 404 is a note in her typewriter (Joe: a share card for it too, 2026-12-11)
    ['404', notFound.title, '/kit/ref/typewriter.webp', null],
    ...notebook.map((p, i) => [p.slug, p.title, ...(drawn(site)[p.slug] ?? [firstPicture(p), shapes[(i + 4) % shapes.length]])]),
  ];
}
