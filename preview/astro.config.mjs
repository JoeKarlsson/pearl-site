import { copyFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import cloudflare from '@astrojs/cloudflare';
import tina from '@tinacms/astro/integration';
import { tinaAdminDevRedirect } from '@tinacms/astro/vite';
import { minify } from 'vite';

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

// The editor's pages load /admin/bridge.js to send it their form fields. Tina copies that file to dist/client, but the
// Cloudflare adapter (15 on) deploys the folder it hands this hook, so without this the editor shows no fields
// (github.com/tinacms/tinacms/issues/8247; delete this once that ships). A failed copy fails the build.
const editorBridge = {
  name: 'editor-bridge',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const tinaAstro = createRequire(import.meta.url).resolve('@tinacms/astro/integration');
      await mkdir(new URL('admin/', dir), { recursive: true });
      await copyFile(createRequire(tinaAstro).resolve('@tinacms/bridge'), new URL('admin/bridge.js', dir));
    },
  },
};

// Layout.astro loads the site's scripts as classic scripts by URL (`?url`), which Vite copies as they are, comments and
// all: scrapbook.js went out as 100 KB, and it holds first paint. This minifies each one as it's written, as a script
// (not a module), so the names other scripts read (globalThis.placement, window.track) stay as they are.
const minifyPageScripts = {
  name: 'minify-page-scripts',
  apply: 'build',
  async generateBundle(_, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.type !== 'asset' || !/^_astro\/.+\.js$/.test(file.fileName)) continue;
      const { code, errors } = await minify(file.fileName, String(file.source), { module: false });
      if (errors.length) throw new Error(`${file.fileName} didn't minify: ${errors.map((e) => e.message).join('; ')}`);
      file.source = code;
    }
  },
};

// 'file' writes about.html instead of about/index.html, so Cloudflare serves
// /a/about directly (no 307 to /a/about/) and finds each a/404.html itself.
// site: her domain, used for canonicals, share cards, the sitemap, robots.txt, security.txt, JSON-LD and Plausible.
export default defineConfig({
  site: 'https://pearlmonroe.fyi',
  build: { format: 'file' },
  // no sessions and no image service: the site has neither, so the Worker needs no KV store or Images binding
  adapter: editing ? node({ mode: 'standalone' }) : cloudflare({ prerenderEnvironment: 'node', imageService: 'passthrough' }),
  session: false,
  integrations: [tina(), islandRoute, editorBridge],
  vite: {
    plugins: editing ? [tinaAdminDevRedirect()] : [minifyPageScripts],
    ssr: { noExternal: ['@tinacms/astro', '@tinacms/bridge'] },
  },
});
