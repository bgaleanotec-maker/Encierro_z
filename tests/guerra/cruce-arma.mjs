// La foto del arma (gun.js) contra el dibujo directo mientras todo cambia a la vez: disparar, recargar, cambiar de arma,
// quitar el silenciador, aspecto de la tienda, zurdos, rotar la pantalla, bajar la calidad y volver del segundo plano.
// Una foto vieja se vería como otra arma o el arma corrida. Uso: node tests/guerra/cruce-arma.mjs
import { instalar } from '../juego/dom.mjs';
import { createRequire } from 'node:module';
const { createCanvas } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 360, H: 800, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
globalThis.__lienzoReal = true;
const R = new URL('../../www/js/', import.meta.url).href;
await import(R + 'main.js');
const Gun = await import(R + 'gun.js'), W3 = await import(R + 'world.js'), S = (await import(R + 'settings.js')).settings, Niv = await import(R + 'armas-niveles.js');
let semilla = 11; const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const uno = (l) => l[Math.floor(azar() * l.length)];
const ARMAS = ['pistola', 'escopeta', 'rifle', 'magnum'], PIEL = { id: 'prueba', cuerpo: '#7a1f1f', detalle: '#d8b24a' };
let W = 360, H = 800, A, B, a, b;
const lienzos = () => { A = createCanvas(W, H); B = createCanvas(W, H); a = A.getContext('2d'); b = B.getContext('2d'); };
lienzos();
const e = { id: 'pistola', ads: 0, kick: 0, recarga: -1, cambio: 1, t: 500, swayX: 0, swayY: 0, flash: false, mejoras: null };
let peor = 0, cual = '', n = 0, dt = 1 / 60, desde = 99, que = '';
for (let i = 0; i < 2600; i++) {
  e.t += dt; desde++;
  e.kick = Math.max(0, e.kick - dt * 9); e.flash = false;
  e.swayX = 0.006 * Math.sin(i * 0.05); e.swayY = 0.004 * Math.cos(i * 0.04);
  if (e.recarga >= 0) { e.recarga += dt / 1.2; if (e.recarga >= 1) e.recarga = -1; }
  e.cambio = Math.min(1, e.cambio + dt / 0.32);
  if (azar() < 0.05) {
    desde = 0; que = uno(['tiro', 'recarga', 'arma', 'nivel', 'piel', 'mano', 'rotar', 'calidad', 'mira', 'fondo']);
    if (que === 'tiro') { e.kick = 1; e.flash = true; } else if (que === 'recarga') e.recarga = 0;
    else if (que === 'arma') { e.id = uno(ARMAS); e.cambio = 0; e.recarga = -1; } else if (que === 'nivel') { Niv.ponerXp(e.id, uno(Niv.UMBRALES)); e.mejoras = Niv.aspecto(e.id, null); }
    else if (que === 'piel') e.mejoras = Niv.aspecto(e.id, azar() < 0.5 ? PIEL : null);
    else if (que === 'mano') S.mano = S.mano === 'izq' ? 'der' : 'izq';
    else if (que === 'rotar') { [W, H] = [H, W]; lienzos(); }
    else if (que === 'calidad') Gun.forzarCalidadArma(uno([0, 1]));
    else if (que === 'mira') e.ads = uno([0, 0.5, 1]); else Gun.rehacerDibujos();
  }
  W3.ponerCamara(0, 0, W, H, 70 * Math.PI / 180);
  const sinFoto = new Proxy(b, { get: (o, k) => (k === 'canvas' ? undefined : typeof o[k] === 'function' ? o[k].bind(o) : o[k]), set: (o, k, v) => { o[k] = v; return true; } });
  for (const g of [a, b]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); }
  Gun.dibujarArma(a, e);
  if (i % 3 && desde > 3) continue; // siempre justo después de un cambio, y si no, de vez en cuando
  Gun.dibujarArma(sinFoto, e);
  const p = a.getImageData(0, 0, W, H).data, q = b.getImageData(0, 0, W, H).data;
  let s = 0, m = 0;
  for (let k = 0; k < p.length; k += 4) { if (!p[k + 3] && !q[k + 3]) continue; m++; if (Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]) + Math.abs(p[k + 3] - q[k + 3]) > 150) s++; }
  // Este lienzo de pruebas (no los navegadores) deja opaco el hueco de la lente si el arma es una franja baja.
  if (e.cambio < 1 && e.mejoras && e.mejoras.mira) continue;
  if (m > W * H * 0.5) continue; // el resplandor del disparo llena la pantalla y va con el reloj de verdad: no es la foto
  const f = m > 400 ? s / m : 0; n++;
  if (f > peor) { peor = f; cual = `cuadro ${i}, ${e.id}, ${desde} cuadros después de «${que}», mira ${e.ads}, ${S.mano}, ${W}x${H}, recarga ${e.recarga.toFixed(2)}, cambio ${e.cambio.toFixed(2)}`; }
}
console.log(`  · foto hecha ${Gun.estadoFoto.hechas} veces y usada ${Gun.estadoFoto.usadas}`);
ok(peor < 0.12, `${n} cuadros comparados: el peor tiene ${(peor * 100).toFixed(1)} % de los píxeles distintos (${cual})`);
process.exit(process.exitCode || 0);
