// Every public page's path, for the sitemap (and the 404's closest-page guess, which reads the sitemap).
// A page added under src/pages must be added here; tests/site.spec.mjs fails if the two drift.
import { nav, series, products } from './site';

export const publicPaths = [
  '/',
  ...nav.map((n) => `/${n.href}`),
  ...series.map((s) => `/work/${s.slug}`),
  ...products.map((p) => `/shop/${p.slug}`),
];
