import type { APIRoute } from 'astro';

// Crawlers are welcome; the preview itself stays out of search through the X-Robots-Tag in public/_headers.
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', site)}\n`, { headers: { 'Content-Type': 'text/plain' } });
