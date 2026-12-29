// Asks the live site for every page's editor form fields the way Pearl's editor does (@tinacms/bridge posts to
// each /tina-island/ endpoint a page names) and fails if any region gives none, or if the bridge itself isn't there:
// on 2026-12-25 an update stopped it being deployed and every form was empty for four days. Run after each deploy and daily
// (.github/workflows), since a 405 from the Worker or a Tina Cloud failure leaves her editor with no fields
// (Joe, 2026-12-16: "We cannot have regression here ever").
// Usage: node scripts/editor-fields.mjs https://pearlmonroe.fyi
const base = process.argv[2];
if (!base) throw new Error('usage: node scripts/editor-fields.mjs <site url>');

const text = async (url, init) => {
  const response = await fetch(url, init);
  return { status: response.status, body: await response.text() };
};

const sitemap = await text(new URL('/sitemap.xml', base));
if (sitemap.status !== 200) throw new Error(`sitemap.xml answered ${sitemap.status}`);
const pages = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(new URL(m[1]).pathname, base));

const endpoints = new Set();
for (const page of pages) {
  const { status, body } = await text(page);
  if (status !== 200) throw new Error(`${page.pathname} answered ${status}`);
  for (const m of body.matchAll(/data-tina-island="([^"]+)"/g)) endpoints.add(m[1].replaceAll('&amp;', '&'));
}
if (endpoints.size === 0) throw new Error('no page names an editable region');

// the script the pages load inside the editor (@tinacms/astro's TinaIsland)
const bridge = await fetch(new URL('/admin/bridge.js', base));
await bridge.arrayBuffer();
if (bridge.status !== 200 || !bridge.headers.get('content-type')?.includes('javascript'))
  throw new Error(`/admin/bridge.js answered ${bridge.status} ${bridge.headers.get('content-type')}: no page can reach the editor, so every form is empty`);

const failures = [];
for (const endpoint of endpoints) {
  const { status, body } = await text(new URL(endpoint, base), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-tina-preview+json', 'X-Tina-Prime': '1', 'Sec-Fetch-Site': 'same-origin' },
    body: '{}',
  });
  if (status !== 200 || !body.includes('data-tina-form=')) failures.push(`${endpoint}: ${status} ${body.slice(0, 80)}`);
}
if (failures.length) {
  console.error(`The editor gets no form fields for ${failures.length} of ${endpoints.size} regions:\n${failures.join('\n')}`);
  process.exit(1);
}
console.log(`The editor gets form fields for all ${endpoints.size} regions on ${pages.length} pages.`);
