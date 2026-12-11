import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import tina from '@tinacms/astro/integration';
import { tinaAdminDevRedirect } from '@tinacms/astro/vite';

// `npm run cms` sets TINA_EDIT=1: the editor needs Tina's integration and one route rendered on request
// (/tina-island/[name], src/lib/island-route.ts), which needs an adapter. The published build leaves all three
// out and stays plain static pages.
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
  ...(editing && {
    adapter: node({ mode: 'standalone' }),
    integrations: [tina(), islandRoute],
    vite: { plugins: [tinaAdminDevRedirect()], ssr: { noExternal: ['@tinacms/astro', '@tinacms/bridge'] } },
  }),
});
