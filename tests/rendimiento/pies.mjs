// Zombis encima del jugador (cámara encendida): cuántos píxeles se copian de más por cuadro para desvanecer los
// pies. Antes, dos pantallas enteras por zombi, aunque los pies no se vieran.
// Uso: node tests/rendimiento/pies.mjs
import { instalar } from '../juego/dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const W = 360, H = 800, PANT = W * H * 4;
instalar({ W, H, nativo: true });
let px = 0, trazos = 0;
const g = { addColorStop() {} };
const falso = (c) => new Proxy({}, { get: (o, k) => k === 'canvas' ? c : /^create/.test(String(k)) ? () => g : k === 'getTransform' ? () => ({ a: 2 })
  : k === 'clearRect' ? (x, y, w, h) => { px += w * h; } : k === 'drawImage' ? (im, ...a) => { px += a.length > 4 ? a[2] * a[3] : im.width * im.height; } : k === 'fill' ? () => { trazos++; } : () => {}, set: () => true });
document.createElement = () => { const c = { width: 1, height: 1 }; const x = falso(c); c.getContext = () => x; return c; };
const Z = await import('../../www/js/enemies.js'), w = await import('../../www/js/world.js');
w.ponerOjo(1.35);
const ctx = falso({ width: W * 2, height: H * 2 });
function medir(d, pitch) {
  Z.limpiar(); Object.assign(Z.mundo, { sala: true, desvanecerPies: true });
  for (let i = 0; i < 4; i++) { const e = Z.generar('walker', 0, 0, d, d); e.a = (i - 1.5) * 0.2; e.d = d; e.entra = 0; }
  w.ponerCamara(0, pitch, W, H, 70 * Math.PI / 180, 0, 0); Z.maquetar(); Z.dibujar(ctx);
  px = trazos = 0; Z.dibujar(ctx);
  return px / PANT;
}
const frente = medir(1.3, 0), abajo = medir(1.8, -0.35);
ok(frente < 1, `4 zombis atacando a 1,3 m, mirando al frente: ${frente.toFixed(1)} pantallas copiadas por cuadro (antes 8)`);
ok(abajo < 3.2, `4 zombis a 1,8 m mirando un poco hacia abajo (pies a la vista): ${abajo.toFixed(1)} pantallas por cuadro (antes 8)`);
process.exit(process.exitCode || 0);
