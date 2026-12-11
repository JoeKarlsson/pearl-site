import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import cloudflare from '@astrojs/cloudflare';
import tina from '@tinacms/astro/integration';
import { tinaAdminDevRedirect } from '@tinacms/astro/vite';

// Tina's editor re-renders a page's editable part on request (/tina-island/[name], src/lib/island-route.ts) for
// click-to-edit, so that one route needs an adapter; every other page is prerendered to plain HTML.
// `npm run cms` (TINA_EDIT=1) serves it from Node on this machine; the published site from Cloudflare, prerendering
// in Node so the build can still read the disk (share cards, src/components/Layout.astro).
const editing = process.env.TINA_EDIT === '1';
const islandRoute = {
  name: 'tina-island-route',
  hooks: {
    'astro:config:setup': ({ injectRoute }) =>
      injectRoute({ pattern: '/tina-island/[name]', entrypoint: './src/lib/island-route.ts', prerender: false }),
  },
};

// 'file' writes about.html instead of about/index.html, so Cloudflare serves
// /a/about directly (no 307 to /a/about/) and finds each a/404.html itself.
// site: the preview's address, used for absolute share-card URLs; her domain replaces it at launch.
export default defineConfig({
  site: 'https://pearl-preview.joekarlsson1.workers.dev',
  build: { format: 'file' },
  // no sessions and no image service: the site has neither, so the Worker needs no KV store or Images binding
  adapter: editing ? node({ mode: 'standalone' }) : cloudflare({ prerenderEnvironment: 'node', imageService: 'passthrough' }),
  session: false,
  integrations: [tina(), islandRoute],
  vite: {
    plugins: editing ? [tinaAdminDevRedirect()] : [],
    ssr: { noExternal: ['@tinacms/astro', '@tinacms/bridge'] },
  },
});
