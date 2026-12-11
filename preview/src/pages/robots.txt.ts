import type { APIRoute } from 'astro';

// Pearl's work trains no AI model, but search and AI-search crawlers still read the site so people can find her
// (DECISIONS.md 2026-12-10). Each token below is a vendor's training-only crawler; their search crawlers fall under *.
// The preview itself stays out of search through the X-Robots-Tag in public/_headers.
const trainingCrawlers = ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'meta-externalagent', 'CCBot'];

export const GET: APIRoute = ({ site }) =>
  new Response(
    `${trainingCrawlers.map((bot) => `User-agent: ${bot}`).join('\n')}\nDisallow: /\n\nUser-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', site)}\n`,
    { headers: { 'Content-Type': 'text/plain' } },
  );
