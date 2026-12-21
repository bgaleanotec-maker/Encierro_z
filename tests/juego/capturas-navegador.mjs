// Capturas reales (con HUD) cuando haya Chromium de Playwright: npx playwright install chromium
// Uso: npx http-server www -p 8080 -s &  node tests/juego/capturas-navegador.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const OUT = new URL('../../docs/capturas/', import.meta.url).pathname;
const b = await chromium.launch();
for (const [w, h] of [[1920, 1080], [2400, 1080]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.error('[página]', e.message));
  await p.addInitScript(() => localStorage.setItem('sv.ajustes.v1', JSON.stringify({ tutorialVisto: true })));
  await p.goto('http://127.0.0.1:8080/?net=local'); await p.waitForTimeout(2500);
  await p.screenshot({ path: `${OUT}titulo-${w}x${h}.png` });
  await p.click('#btnSolo'); await p.waitForTimeout(9000);
  await p.evaluate(() => { const { Z, aim } = window.__juego; Z.enemigos.filter((e) => !e.muerto).forEach((e, i) => { e.a = aim.yaw + (i - 2) * 0.16; e.d = [3.2, 6, 9.5, 14, 19][i % 5]; }); });
  await p.waitForTimeout(60); await p.screenshot({ path: `${OUT}juego-${w}x${h}.png` });
  await p.goto('http://127.0.0.1:8080/?net=local'); await p.waitForTimeout(800);
  await p.click('#btnCoop'); await p.fill('#inNombre', 'Brian'); await p.click('#btnNombreOk'); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${OUT}sala-${w}x${h}.png` });
  await ctx.close();
}
await b.close();
