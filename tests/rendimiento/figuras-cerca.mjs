// Zombis encima (a menos de 1,5 m, atacando): siguen en 3D. En el celular de Brian (24 dic) los que llegaban
// al lado salían con el dibujo plano y, desde ahí, todos los demás también.
// Uso: node tests/rendimiento/figuras-cerca.mjs
import { instalar, errores } from '../juego/dom.mjs';
import { contador } from './gl-contador.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const W = 412, H = 915, D = 2, WWW = new URL('../../www/', import.meta.url).pathname;
instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
globalThis.devicePixelRatio = D;
const g = contador(WWW);
const imp = (p) => import(new URL('../../www/js/' + p, import.meta.url).href);
await imp('main.js');
const [V, F, Zb] = await Promise.all(['armas3d/visor.js', 'armas3d/figuras.js', 'enemies.js'].map(imp));
const { G, aim, Z, paso } = globalThis.__juego;
const { el } = await import('../juego/dom.mjs');
el('btnSolo').click(); for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 25));
G.ctx = new Proxy({ canvas: { width: W * D, height: H * D } }, { get: (t, k) => (k === 'canvas' ? t.canvas : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 9 }) : k === 'getTransform' ? () => ({ a: D, b: 0, c: 0, d: D, e: 0, f: 0 }) : () => {}), set: () => true });
await V.preparar({ ...g.opciones });
await F.pedir('zombi'); V.prender(); F.limitar(F.maximo()); F.prender();
let fallo = '';
const orig = Zb.capaZombi.cuadro;
Zb.capaZombi.cuadro = (...a) => { try { return orig(...a); } catch (e) { fallo = fallo || (e && e.stack || String(e)); throw e; } };
for (const [n, d, txt] of [[3, 3, 'tres a 3 m'], [3, 1.2, 'tres a 1,2 m'], [5, 0.7, 'cinco encima (0,7 m)'], [8, 0.45, 'ocho pegados (0,45 m)']]) {
  Z.limpiar(); G.porGenerar = 5; G.genT = 99;
  for (let k = 0; k < n; k++) Object.assign(Z.generar(['walker', 'runner', 'brute', 'walker'][k % 4], 0, 0, 5, 5), { a: (k - (n - 1) / 2) * 0.25, d: d + k * 0.15, atk: 0.2, entra: 0, lunge: 0.3 });
  let pintadas = 0, intentos = 0; const pin = Zb.capaZombi.pintar;
  if (pin) Zb.capaZombi.pintar = (ctx, e) => { intentos++; const r = pin(ctx, e); if (r) pintadas++; return r; };
  for (let i = 0; i < 40; i++) { G.hp = 100; aim.dragYaw = 0; aim.dragPitch = -0.1; for (const e of Z.enemigos || []) { e.d = Math.max(e.d, d * 0.9); e.atk = 0.2; } paso(1 / 60); }
  if (pin) Zb.capaZombi.pintar = pin;
  ok(!!Zb.capaZombi.cuadro && !fallo, `${txt}: el 3D sigue prendido ${fallo ? '— ' + fallo.split('\n').slice(0, 3).join(' | ') : ''}`);
  ok(intentos > 0 && pintadas / intentos > 0.9, `${txt}: salen en 3D (${pintadas} de ${intentos})`);
  if (fallo) break;
}
ok(!errores.length, `sin errores ${errores.slice(0, 2).join(' | ')}`);
process.exit(process.exitCode || 0);
