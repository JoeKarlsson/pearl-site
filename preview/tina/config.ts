// Pearl's editor. Each collection is one of her content files in src/content, which the pages read through
// src/data/site.ts. Without TINA_CLIENT_ID and TINA_TOKEN, `npm run cms` runs Tina in local mode: no account,
// and Save writes straight to the files. With them (Tina Cloud), Save commits to the repo's branch instead.
// The account those keys belong to can change (Joe's now, Pearl's later) without touching this file.
import { defineConfig } from 'tinacms';
import { collections } from './schema';

export default defineConfig({
  branch: process.env.TINA_BRANCH || 'main',
  clientId: process.env.TINA_CLIENT_ID || null,
  token: process.env.TINA_TOKEN || null,
  build: { outputFolder: 'admin', publicFolder: 'public' },
  // Her photos live in public/kit; scripts/photo-variants.mjs makes the sized copies at build time, and only
  // from these formats: any other upload would stop the build.
  media: { tina: { mediaRoot: 'kit', publicFolder: 'public' }, accept: ['image/jpeg', 'image/png', 'image/webp'] },
  schema: { collections },
  // Tina has no theme setting: dress the editor in Pearl's look (public/editor-brand.css), name and favicon.
  cmsCallback: (cms) => {
    document.title = "Pearl's editor";
    // The last icon link wins, so this replaces Tina's llama in the tab.
    document.head.append(Object.assign(document.createElement('link'), { rel: 'icon', href: '/favicon-oyster.svg' }));
    document.body.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/editor-brand.css' }));
    return cms;
  },
});
