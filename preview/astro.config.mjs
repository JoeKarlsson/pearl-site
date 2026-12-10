import { defineConfig } from 'astro/config';
// 'file' writes about.html instead of about/index.html, so Cloudflare serves
// /a/about directly (no 307 to /a/about/) and finds each a/404.html itself.
// site: the preview's address, used for absolute share-card URLs; her domain replaces it at launch.
export default defineConfig({ site: 'https://pearl-preview.joekarlsson1.workers.dev', build: { format: 'file' } });
