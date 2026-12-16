// Picks how much of CI a push needs from the files it changed (one path per line on stdin):
//   docs     only notes and docs: no tests, nothing to deploy
//   content  only Pearl's words and lists (what a Tina save writes): her pages tested in Chrome, then deployed
//   full     anything else: every browser and every spec
// An empty list is "full", since a push whose files can't be listed is no proof that nothing changed.

import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const isContent = (path) => path.startsWith('preview/src/content/');
const isDocs = (path) => path.startsWith('docs/') || (path.endsWith('.md') && !path.startsWith('preview/'));

export function pickLane(paths) {
  if (paths.length === 0) return 'full';
  if (paths.every(isDocs)) return 'docs';
  if (paths.every((path) => isDocs(path) || isContent(path))) return 'content';
  return 'full';
}

// import.meta.url is the real path; compare the real path run, so a space or a symlink in it (macOS temp folders)
// can't make the script print nothing
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const input = await new Response(process.stdin).text();
  const paths = input.split('\n').map((line) => line.trim()).filter(Boolean);
  process.stdout.write(`${pickLane(paths)}\n`);
}
