// Astro writes src/pages/a/404.astro to dist/a/404/index.html; Cloudflare's
// 404-page handling looks for dist/a/404.html.
import { copyFileSync, existsSync, readdirSync } from 'node:fs';
for (const dir of readdirSync('dist', { withFileTypes: true })) {
  const built = `dist/${dir.name}/404/index.html`;
  if (dir.isDirectory() && existsSync(built)) copyFileSync(built, `dist/${dir.name}/404.html`);
}
