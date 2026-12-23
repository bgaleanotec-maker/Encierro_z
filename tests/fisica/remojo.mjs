// Remojo: 12 partidas de 2 minutos con entradas al azar (armas, granadas, bengalas, giros, cuadros irregulares,
// cuarto calibrado o no). Busca números rotos, zombis que nunca llegan, cosas fuera de las paredes y reservas
// que no se devuelven. Uso: node tests/fisica/remojo.mjs
import { instalar, el, errores } from '../juego/dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 360, H: 800, nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
const R = new URL('../../www/js/', import.meta.url).href;
await import(R + 'main.js');
const { G, aim, Z } = globalThis.__juego;
const Gm = await import(R + 'game.js'), Gr = await import(R + 'granadas.js'), FJ = await import(R + 'fisica-juego.js'), Cal = await import(R + 'calibracion.js'), C = await import(R + 'camera.js'), Esc = await import(R + 'escenarios.js'), Cb = await import(R + 'combate.js');
let s = +(process.env.SEMILLA || 777);
Math.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const g = { addColorStop() {} };
G.ctx = new Proxy({}, { get: (o, k) => (k === 'canvas' ? { width: 720, height: 1600 } : /^create/.test(String(k)) ? () => g : k === 'measureText' ? () => ({ width: 9 }) : () => {}), set: () => true });
document.createElement = ((f) => (t) => (t === 'canvas' ? { width: 1, height: 1, getContext: () => G.ctx } : f(t)))(document.createElement);
let rotos = 0, fuera = 0, atasco = 0, oleadas = 0, peorVivo = 0;
const mal = (...v) => v.some((x) => !Number.isFinite(x));
for (let p = 0; p < 12; p++) {
  const sala = p % 2 === 1;
  C.camara.activa = sala; Esc.elegir(sala ? 'casa' : 'niebla'); Cal.borrar();
  if (p % 4 === 3) { Cal.marcar(0, -0.4, 1.35); Cal.marcar(1.5, -0.6, 1.35); Cal.marcar(-1.7, -0.35, 1.35, true); }
  Gm.nuevaPartida(false); Gm.iniciarOleada(1 + (p % 5));
  const vida = new Map(); let t = 0;
  while (t < 120) {
    const dt = Math.random() < 0.02 ? Math.random() * 0.6 : Math.random() < 0.2 ? 1 / 25 : 1 / 60;
    if (Math.random() < 0.05) G.gatillo = !G.gatillo;
    if (Math.random() < 0.01) Gm.cambiarArma((Math.random() * 4) | 0);
    if (Math.random() < 0.01) { Gr.inv.granadas = 3; Gr.preparar(); } if (Math.random() < 0.03) Gr.soltar();
    if (Math.random() < 0.004) { Gr.inv.bengalas = 1; Gr.lanzarBengala(); }
    aim.dragYaw += (Math.random() - 0.5) * 0.2; aim.dragPitch = -0.1 + (Math.random() - 0.5) * 0.4;
    // la mitad del tiempo apunta a alguien, para que haya bajas
    const o = Z.enemigos.find((e) => !e.muerto); if (o && Math.random() < 0.5) aim.dragYaw = o.a;
    G.hp = 100; Cb.C.vidas = 3; Cb.C.sangrado = false;
    Gm.avanzar(dt); t += Math.min(dt, 0.0667);
    for (const e of Z.enemigos) {
      if (mal(e.a, e.d, e.hp, e.kvx, e.kvz, e.fase)) rotos++;
      if (e.muerto) { vida.delete(e); continue; }
      if (sala && Z.mundo.limite && e.d > Z.mundo.limite(e.a) + 1e-6 && e.d > 1.16) fuera++;
      const v = (vida.get(e) || 0) + Math.min(dt, 0.0667); vida.set(e, v);
      if (e.d <= 1.2) vida.set(e, 0);
      peorVivo = Math.max(peorVivo, vida.get(e)); if (vida.get(e) > 60) atasco++;
    }
    for (const b of FJ.mundo.cuerpos) if (mal(b.x, b.y, b.z, b.vx, b.vy, b.vz) || b.y < -3) rotos++;
    for (const b of Gr.objetos) if (b.vivo && mal(b.x, b.y, b.z)) rotos++;
    if (mal(aim.yaw, aim.pitch, G.shake, G.retroP, G.retroY, G.hp)) rotos++;
  }
  oleadas += G.oleada;
}
ok(rotos === 0, `ningún número roto (${rotos})`);
ok(fuera === 0, `ningún zombi al otro lado de la pared (${fuera})`);
ok(atasco === 0, `ningún zombi atascado: el que más tardó en llegar o morir, ${peorVivo.toFixed(0)} s`);
ok(oleadas > 24, `las oleadas avanzan (${oleadas} en total)`);
G.estado = 'juego'; Gm.salir();
const c = FJ.cuenta();
ok(c.cuerpos === 0 && c.munecos === 0, `al salir no quedan cuerpos (${JSON.stringify(c)})`);
ok(errores.length === 0, 'sin errores');
process.exit(process.exitCode || 0);
