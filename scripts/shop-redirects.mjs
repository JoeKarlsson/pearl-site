// A product Pearl deletes in the editor keeps its address: it forwards to the shop
// (DECISIONS.md, 2026-12-14). Reads every saved version of the shop from git history,
// and appends a redirect to the built _redirects for each product address that's gone.
// Runs in the deploy job, which has the full history; a shallow clone is an error.
//   node scripts/shop-redirects.mjs preview/.cloudflare/output/v1/workers/default/assets/_redirects
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SHOP = 'preview/src/content/shop/shop.json';

// lines to add: one per slug that had a page and has none now, unless _redirects already sends it somewhere
export function goneProductRedirects({ everSlugs, currentSlugs, redirects }) {
  const current = new Set(currentSlugs);
  const handled = new Set(redirects.split('\n').map((line) => line.trim().split(/\s+/)[0]).filter(Boolean));
  return [...new Set(everSlugs)]
    .filter((slug) => !current.has(slug) && !handled.has(`/shop/${slug}`))
    .sort()
    // an old Stripe link still sends buyers to the thank-you page after they pay
    .flatMap((slug) => [`/shop/${slug} /shop 301`, `/shop/${slug}/thanks /shop 301`, `/shop/${slug}/thanks/digital /shop 301`]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const target = process.argv[2];
  if (!target) throw new Error('usage: node scripts/shop-redirects.mjs <path to the built _redirects>');
  const root = fileURLToPath(new URL('..', import.meta.url));
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') throw new Error('shop-redirects needs the full git history (fetch-depth: 0)');
  const slugsIn = (json) => JSON.parse(json).products.map((p) => p.slug);
  const everSlugs = git('log', '--format=%H', '--', SHOP).split('\n').filter(Boolean).flatMap((commit) => slugsIn(git('show', `${commit}:${SHOP}`)));
  const lines = goneProductRedirects({ everSlugs, currentSlugs: slugsIn(readFileSync(root + SHOP, 'utf8')), redirects: readFileSync(target, 'utf8') });
  if (lines.length) appendFileSync(target, `\n# products deleted in the editor forward to the shop (scripts/shop-redirects.mjs)\n${lines.join('\n')}\n`);
  console.log(`${lines.length} deleted products forward to the shop`);
}
