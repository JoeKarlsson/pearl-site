// Every click-to-edit region, by the name its page gives <TinaIsland>. Inside the editor, /tina-island/[name]
// fetches the region's documents through Tina (so the data carries field paths) and renders its body with them.
import { requestWithMetadata } from '@tinacms/astro/data';
import type { IslandRegistry } from '@tinacms/astro/experimental';
import client from '../../tina/__generated__/client';
import AboutBody from '../components/bodies/AboutBody.astro';
import BeliefBody from '../components/bodies/BeliefBody.astro';
import BibliographyBody from '../components/bodies/BibliographyBody.astro';
import ColophonBody from '../components/bodies/ColophonBody.astro';
import ContactBody from '../components/bodies/ContactBody.astro';
import DeskNoteBody from '../components/bodies/DeskNoteBody.astro';
import HomeAboutBody from '../components/bodies/HomeAboutBody.astro';
import NotFoundBody from '../components/bodies/NotFoundBody.astro';
import PostcardsBody from '../components/bodies/PostcardsBody.astro';
import ProductBody from '../components/bodies/ProductBody.astro';
import SeriesBody from '../components/bodies/SeriesBody.astro';
import ShelfBody from '../components/bodies/ShelfBody.astro';
import SiteNavBody from '../components/bodies/SiteNavBody.astro';
import ShopBody from '../components/bodies/ShopBody.astro';
import WishNoteBody from '../components/bodies/WishNoteBody.astro';
import WorkBody from '../components/bodies/WorkBody.astro';
import SeriesNotes from '../components/SeriesNotes.astro';
import { islandWrapper } from './tina';

type Docs = { data: Record<string, any> }[];
// requestWithMetadata types each document's data as unknown; each body reads its own shape from it.
// the first document is the region's own, so the editor opens its form; the rest show under Referenced Files
const load = (...queries: Promise<unknown>[]) =>
  Promise.all(queries.map((q, i) => requestWithMetadata(q as never, i === 0 ? { priority: 'primary' } : undefined))) as Promise<Docs>;
// a region on many pages or beside the page's own one (menu, footer, the home page's pieces) claims no form, so
// the editor still opens the page's own first
const loadBeside = (...queries: Promise<unknown>[]) => Promise.all(queries.map((q) => requestWithMetadata(q as never))) as Promise<Docs>;

const q = client.queries;
const about = () => q.about({ relativePath: 'about.json' });
const site = () => q.site({ relativePath: 'site.json' });
const work = () => q.work({ relativePath: 'work.json' });
const shop = () => q.shop({ relativePath: 'shop.json' });
const postcards = () => q.postcards({ relativePath: 'postcards.json' });

const island = (fetch: () => Promise<Docs>, component: any, propsFromData: (docs: Docs, params: URLSearchParams) => object) => ({
  fetch,
  component,
  wrapper: islandWrapper,
  propsFromData: (docs: unknown, params: URLSearchParams) => propsFromData(docs as Docs, params) as Record<string, unknown>,
});

export const islands: IslandRegistry = {
  home: island(() => load(about(), site()), HomeAboutBody, ([a, s]) => ({ about: a.data.about, site: s.data.site })),
  about: island(() => load(about(), site()), AboutBody, ([a, s]) => ({ about: a.data.about, site: s.data.site })),
  contact: island(() => load(q.contact({ relativePath: 'contact.json' }), site(), about()), ContactBody,
    ([c, s, a]) => ({ contact: c.data.contact, site: s.data.site, about: a.data.about })),
  postcards: island(() => load(postcards(), site()), PostcardsBody,
    ([p, s]) => ({ postcards: p.data.postcards, site: s.data.site })),
  bibliography: island(() => load(q.bibliography({ relativePath: 'bibliography.json' })), BibliographyBody,
    ([b]) => ({ bibliography: b.data.bibliography })),
  notFound: island(() => load(q.notFound({ relativePath: 'not-found.json' }), site(), shop()), NotFoundBody,
    ([n, s, sh]) => ({ notFound: n.data.notFound, site: s.data.site, products: sh.data.shop.products })),
  work: island(() => load(work()), WorkBody, ([w]) => ({ series: w.data.work.series })),
  series: island(() => load(work()), SeriesBody, ([w], params) => ({ series: w.data.work.series, slug: params.get('slug') })),
  shop: island(() => load(shop()), ShopBody, ([s]) => ({ products: s.data.shop.products })),
  product: island(() => load(shop()), ProductBody, ([s], params) => ({ products: s.data.shop.products, slug: params.get('slug') })),
  // on every page: the header's menu and the footer
  nav: island(() => loadBeside(site()), SiteNavBody, ([s], params) => ({ nav: s.data.site.nav, current: params.get('current') ?? undefined })),
  colophon: island(() => loadBeside(site()), ColophonBody, ([s]) => ({ site: s.data.site, nav: s.data.site.nav })),
  // the home page's pieces outside its notebook page
  desk: island(() => loadBeside(about(), site()), DeskNoteBody, ([a, s]) => ({ about: a.data.about, site: s.data.site })),
  belief: island(() => loadBeside(about()), BeliefBody, ([a]) => ({ about: a.data.about })),
  shelf: island(() => loadBeside(shop()), ShelfBody, ([s]) => ({ products: s.data.shop.products })),
  wish: island(() => loadBeside(postcards()), WishNoteBody, ([p]) => ({ postcards: p.data.postcards })),
  seriesNotes: island(() => loadBeside(work()), SeriesNotes, ([w], params) => ({
    s: w.data.work.series.find((x: { slug: string }) => x.slug === params.get('slug')),
    i: Number(params.get('i')),
    heading: params.get('heading') ?? undefined,
  })),
};
