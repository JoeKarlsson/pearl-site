import type { APIRoute } from 'astro';
import { site } from '../../data/site';

// RFC 9116. Expires is a fixed date on purpose: tests/site.spec.mjs fails a month before it lapses, so it gets renewed.
export const securityTxtExpires = '2027-12-10T00:00:00Z';

export const GET: APIRoute = ({ site: base }) =>
  new Response(
    `Contact: mailto:${site.email}\nExpires: ${securityTxtExpires}\nPreferred-Languages: en\nCanonical: ${new URL('/.well-known/security.txt', base)}\n`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
