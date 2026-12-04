// 產站方預設分享圖 public/og-default.png（1200×630）。沒有封面的頁面分享到 LINE、FB 時用這張。
// 顏色從 src/styles/global.css 的淺色 token 讀，不寫死色碼。改了 token 或站名後重跑：npm run og:default
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch {
  console.error('找不到 Playwright。雲端 session 內建；本機要先 npm i -D playwright 並 npx playwright install chromium。');
  process.exit(1);
}

const css = readFileSync(new URL('../../src/styles/global.css', import.meta.url), 'utf8');
const root = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')));
const token = (name) => {
  const m = root.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!m) throw new Error(`global.css 找不到 --${name}`);
  return m[1].trim();
};
const t = Object.fromEntries(['paper', 'ink', 'muted', 'court', 'kitchen', 'apron', 'line', 'ball', 'ball-ink'].map((k) => [k, token(k)]));

// 橫式球場：44×20 呎，非截擊區離網 7 呎。1 呎 = 10 單位。
const court = `
<svg width="520" height="300" viewBox="-30 -30 500 260" xmlns="http://www.w3.org/2000/svg">
  <rect x="-30" y="-30" width="500" height="260" rx="22" fill="${t.apron}"/>
  <rect x="0" y="0" width="150" height="200" fill="${t.court}"/>
  <rect x="150" y="0" width="140" height="200" fill="${t.kitchen}"/>
  <rect x="290" y="0" width="150" height="200" fill="${t.court}"/>
  <g stroke="${t.line}" stroke-width="3" fill="none">
    <rect x="0" y="0" width="440" height="200"/>
    <line x1="150" y1="0" x2="150" y2="200"/><line x1="290" y1="0" x2="290" y2="200"/>
    <line x1="0" y1="100" x2="150" y2="100"/><line x1="290" y1="100" x2="440" y2="100"/>
  </g>
  <line x1="220" y1="-12" x2="220" y2="212" stroke="${t.ink}" stroke-width="5"/>
  <circle cx="345" cy="150" r="13" fill="${t.ball}" stroke="${t['ball-ink']}" stroke-opacity=".3" stroke-width="2"/>
</svg>`;

const html = `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Huninn&display=block">
<style>
  html,body{margin:0}
  body{width:1200px;height:630px;background:${t.paper};color:${t.ink};display:flex;align-items:center;gap:56px;padding:0 72px;box-sizing:border-box;
    font-family:"Noto Sans TC","Noto Sans CJK TC",system-ui,sans-serif}
  .txt{flex:1}
  h1{font-family:Huninn,sans-serif;font-weight:400;font-size:92px;margin:0 0 22px;line-height:1.1}
  p{font-size:38px;margin:0;color:${t.muted};line-height:1.45}
  .url{margin-top:34px;font-size:28px;color:${t.court};letter-spacing:.02em}
</style></head><body>
<div class="txt"><h1>匹克球 TW</h1><p>規則、球拍、入門、哪裡打<br>繁體中文匹克球知識站</p><p class="url">pickleball-tw.com</p></div>
${court}
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: new URL('../../public/og-default.png', import.meta.url).pathname });
await browser.close();
console.log('已產生 public/og-default.png');
