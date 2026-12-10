// The gift card's product photo: a paper card on Pearl's red, made from her kit (oyster mark, fonts,
// cut-out tape, bow and pearls). Writes preview/public/kit/product-gift-card.jpg; run
// node scripts/photo-variants.mjs after it so the site gets its sized copies.
import { chromium } from 'playwright';
import { writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const pub = new URL('../preview/public/', import.meta.url);

const html = `<!doctype html><html><head><base href="${pub.href}"><style>
@font-face { font-family: Stamp; src: url(fonts/PearlStamp.woff2); }
@font-face { font-family: Type; src: url(fonts/PearlTypewriter.woff2); }
@font-face { font-family: Lora; src: url(fonts/Lora-700-italic.woff2); font-weight: 700; font-style: italic; }
html, body { margin: 0; width: 1400px; height: 1050px; background: #ff0b0b; overflow: hidden; }
.card { position: absolute; left: 250px; top: 270px; width: 900px; height: 567px; rotate: -4deg; background: #fbf8f2;
  box-shadow: 0 2px 0 #e6e1d6, 0 30px 50px rgba(60,0,0,.35); border-radius: 22px; }
.card::before { content: ""; position: absolute; inset: 22px; border: 3px dashed #c8070a; border-radius: 12px; }
.mark { position: absolute; left: 58px; top: 52px; width: 150px; }
.name { position: absolute; left: 230px; top: 74px; font: italic 700 86px/1 Lora; color: #141210; }
.what { position: absolute; left: 234px; top: 182px; font: 64px/1 Stamp; color: #c8070a; letter-spacing: .06em; }
.lines { position: absolute; left: 70px; right: 70px; bottom: 70px; font: 34px/1 Type; color: #141210; display: grid; gap: 34px; }
.lines span { display: flex; gap: 18px; } .lines span::after { content: ""; flex: 1; border-bottom: 2px solid #141210; translate: 0 -8px; }
img.k { position: absolute; }
</style></head><body>
<img class="k" src="kit/ref/tape-pink.webp" style="left:560px;top:215px;width:300px;rotate:3deg;z-index:2">
<div class="card">
  <img class="mark" src="kit/oyster-176.webp" alt="">
  <div class="name">Pearl Monroe</div>
  <div class="what">GIFT CARD</div>
  <div class="lines"><span>amount $</span><span>to</span><span>from</span></div>
</div>
<img class="k" src="kit/ref/bow-velvet-red.webp" style="left:1000px;top:690px;width:300px;rotate:14deg">
<img class="k" src="kit/ref/pearl-heart.webp" style="left:150px;top:180px;width:170px;rotate:-12deg">
<img class="k" src="kit/ref/stars-pearl-pair.webp" style="left:1110px;top:150px;width:170px">
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 1050 } });
// a file:// page, so the <base> can load the fonts and cut-outs from disk
const dir = mkdtempSync(join(tmpdir(), 'gift-card-'));
writeFileSync(join(dir, 'card.html'), html);
await page.goto(`file://${dir}/card.html`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: new URL('kit/product-gift-card.jpg', pub).pathname, type: 'jpeg', quality: 88 });
await browser.close();
rmSync(dir, { recursive: true });
