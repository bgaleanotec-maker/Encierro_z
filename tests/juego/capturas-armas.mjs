// Capturas del arma en primera persona (lienzo, sin navegador): cadera, mira, disparo, recarga.
// Uso: node tests/juego/capturas-armas.mjs   (OUT=carpeta, SOLO=pistola,rifle para filtrar, TODO=1 para más cuadros)
import { instalar, el, errores } from './dom.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const W = +(process.env.W || 1920), H = +(process.env.H || 1080);
const OUT = process.env.OUT || new URL('../../docs/capturas', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const solo = process.env.SOLO ? process.env.SOLO.split(',') : null;
const { view } = instalar({ W, H, url: 'http://localhost:8080/', nativo: true });
const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
await import(pathToFileURL(base + '/js/main.js').href);
const { G, aim, Z, paso } = globalThis.__juego;
const pasos = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) paso(dt); };
const png = (name) => { writeFileSync(`${OUT}/${name}`, view.toBuffer('image/png')); console.log('  ·', name); };

pasos(30);
el('btnSolo').click();
for (let i = 0; i < 3; i++) el('tutSiguiente').click();
pasos(60 * 7);
aim.dragYaw = 0; aim.dragPitch = 0;
function acomodar() {
  const vis = Z.enemigos.filter((e) => !e.muerto);
  const ds = [3.4, 6.5, 10, 15, 20];
  vis.forEach((e, i) => { e.a = (i - 1.6) * 0.17 + aim.yaw; e.d = ds[i % ds.length]; e.atk = 99; });
}
// @napi-rs/canvas decodifica las imágenes de forma asíncrona: disparar una vez con cada arma y esperar
for (let i = 0; i < G.inv.length; i++) {
  G.cur = i; G.cambioK = 1; G.inv[i].cargador = 5; G.fuegoCd = 0; G.latch = false; G.gatillo = true; paso(1 / 60); G.gatillo = false; pasos(20);
  G.hp = 20; G.dolor = 1; pasos(2); G.hp = G.max;
}
Z.enemigos.forEach((e) => { e.d = 2; e.a = aim.yaw; e.atk = 0; });
pasos(90);
await new Promise((r) => setTimeout(r, 300));
G.cur = 0; G.hp = G.max; pasos(120);
const t0 = Date.now();
for (let i = 0; i < G.inv.length; i++) {
  const w = G.inv[i];
  const id = w.def.id;
  if (solo && !solo.includes(id)) continue;
  G.cur = i; G.cambioK = 1; G.recargaT = -1; G.hp = G.max;
  w.cargador = w.def.cargador; w.reserva = 99;
  acomodar(); G.apuntando = false; G.gatillo = false; pasos(40);
  acomodar(); paso(1 / 60);
  png(`arma-${id}-cadera-${W}x${H}.png`);
  // disparo desde la cadera: 2 cuadros después del tiro
  G.fuegoCd = 0; G.latch = false; G.gatillo = true; paso(1 / 60); G.gatillo = false; paso(1 / 60);
  png(`arma-${id}-disparo-${W}x${H}.png`);
  pasos(30);
  // mira
  G.apuntando = true; pasos(30); acomodar(); paso(1 / 60);
  png(`arma-${id}-mira-${W}x${H}.png`);
  G.fuegoCd = 0; G.latch = false; G.gatillo = true; paso(1 / 60); G.gatillo = false; paso(1 / 60);
  png(`arma-${id}-mira-disparo-${W}x${H}.png`);
  G.apuntando = false; pasos(40);
  // impacto en la cabeza del zombi más cercano
  {
    acomodar(); paso(1 / 60);
    const e = Z.enemigos.filter((z) => !z.muerto && !z.pacifico).sort((a, b) => a.d - b.d)[0];
    if (e) {
      aim.dragYaw = e.a; aim.dragPitch = Math.atan2(-1.6 + e.T.alto * 0.88, e.d);
      pasos(3);
      G.fuegoCd = 0; G.latch = false; G.gatillo = true; paso(1 / 60); G.gatillo = false; pasos(3);
      png(`arma-${id}-impacto-${W}x${H}.png`);
      aim.dragYaw = 0; aim.dragPitch = 0; pasos(30);
    }
  }
  // recarga en varios momentos
  w.cargador = 0; G.fuegoCd = 1;
  G.recargaT = 0; G.recargaFase = 0;
  const marcas = process.env.TODO ? [0.15, 0.3, 0.45, 0.6, 0.75, 0.9] : [0.3, 0.6];
  let prev = 0;
  for (const k of marcas) {
    const objetivo = k * w.def.recarga;
    while (G.recargaT >= 0 && G.recargaT < objetivo) paso(1 / 60);
    png(`arma-${id}-recarga${Math.round(k * 100)}-${W}x${H}.png`);
    prev = k;
  }
  while (G.recargaT >= 0) paso(1 / 60);
  G.fuegoCd = 0;
}
// daño desde un lado: indicador de dirección y viñeta
{
  acomodar(); paso(1 / 60);
  const e = Z.enemigos.find((z) => !z.muerto && !z.pacifico);
  if (e) { e.a = aim.yaw + 1.1; e.d = 1.15; e.atk = 0; G.hp = G.max; pasos(8); png(`dano-direccion-${W}x${H}.png`); }
}
console.log(`listo en ${((Date.now() - t0) / 1000).toFixed(1)} s, errores: ${errores.length}`);
if (errores.length) { console.error(errores); process.exit(1); }
