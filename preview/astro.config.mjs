import { defineConfig } from 'astro/config';
// 'file' writes about.html instead of about/index.html, so Cloudflare serves
// /a/about directly (no 307 to /a/about/) and finds each a/404.html itself.
export default defineConfig({ build: { format: 'file' } });
