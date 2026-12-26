// Fotos del rival para el combate cuando el celular no puede con el 3D: de pie, caminando, golpeado y cayendo, desde
// cinco lados (el otro lado se saca en espejo). Se hacen con el mismo modelo y las mismas posturas del 3D, a 6 m.
// Cada una sale dos veces: con el color del equipo en negro y en blanco; la diferencia dice dónde va ese color.
//   GL=... xvfb-run -a node --no-warnings tools/guerra/escena.mjs fotos-combate SALE && python3 tools/guerra/fotos-combate.py SALE
// Si cambia el modelo del soldado, se corre otra vez y ya.
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const { createCanvas } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const M = 140, S = 2, D = 6, PASOS = 6, PI = Math.PI; // px por metro, sobremuestreo, metros, pasos del caminar
const PIE = { w: 1.7, h: 2.0, piso: 0.14 }, CAE = { w: 2.4, h: 2.0, piso: 0.30 }; // cuadros, en metros; piso: lo que queda debajo de los pies
const LADOS = [0, 0.55, 1.25, 2.1, PI], CAIDAS = [0.25, 1.57, 2.8], TM = [0.13, 0.24, 0.36, 0.7];
export default async (E) => {
  const { V, Co } = E, Av = await E.imp('avatares.js'), W3 = await E.imp('world.js'), co = Co.coop, sale = process.argv[3];
  co.myId = 'yo'; co.nombre = 'A'; co.jugadores.clear(); co.jugadores.set('b', E.ficha('b', 'B', 0, 5)); co.enPartida = true; co.modoPartida = 'todos';
  V.empezar({ modo: 'todos', en: '', vidas: 3, salidas: { yo: [0, -5], b: [0, 5] }, colores: { yo: 2, b: 3 }, tiempo: 300 }); await E.cuadro(false);
  const W = 1000, H = 1000, foc = M * S * D, cam = () => W3.ponerCamara(0, -Math.atan2(0.62, D), W, H, 2 * Math.atan(H / 2 / foc), 0, 0);
  const c = createCanvas(W, H), x = c.getContext('2d'), info = { m: M, pasos: PASOS, pie: PIE, cae: CAE, lados: LADOS, caidas: CAIDAS, tm: TM, boca: [] };
  const foto = (nombre, celda, rel, o3) => {
    for (const color of ['#000000', '#ffffff']) {
      const f = { id: nombre + color, ca: 0, d: D, vis: false, o3: { color, nombre: '', hp: 100, frente: true, rel, vx: 0, vz: 0, lado: 1, flash: false, muerto: false, tm: 0, inv: false, t: 1.2, paso: 0, golpe: false, senal: '', cub: 0, ...o3 } };
      cam(); Av.maquetar(f, 0, D); const golpe = o3.golpeado;
      for (let i = 0; i < 40; i++) { f.o3.t += 0.05; if (golpe && i === 38) f.o3.hp = 60; Av.capaAvatar.cuadro([f], 1); } // que la velocidad y la postura se asienten
      x.clearRect(0, 0, W, H); Av.capaAvatar.pintar(x, f);
      const w = Math.round(celda.w * f.u), h = Math.round(celda.h * f.u), s = createCanvas(w, h); s.getContext('2d').drawImage(c, f.sx - w / 2, f.sy + celda.piso * f.u - h, w, h, 0, 0, w, h);
      writeFileSync(`${sale}/${nombre}-${color === '#000000' ? 'n' : 'b'}.png`, s.toBuffer('image/png'));
      if (celda === PIE) { const b = Av.capaAvatar.boca(f); return0(nombre, [(b.x - f.sx) / f.u, (b.y - f.sy) / f.u]); }
    }
  };
  const bocas = {}; function return0(n, b) { bocas[n] = b.map((v) => +v.toFixed(3)); }
  LADOS.forEach((rel, l) => { // de frente el rival casi siempre se mueve de lado; de perfil y de espaldas, hacia adelante
    foto(`p${l}-0`, PIE, rel, {});
    for (let p = 0; p < PASOS; p++) foto(`p${l}-${p + 1}`, PIE, rel, { paso: p / PASOS, vx: l < 2 ? 1.3 : 0, vz: l < 2 ? 0.7 : 1.5 });
    foto(`p${l}-${PASOS + 1}`, PIE, rel, { golpeado: true });
  });
  CAIDAS.forEach((rel, l) => TM.forEach((tm, i) => foto(`c${l}-${i}`, CAE, rel, { muerto: true, tm })));
  info.boca = LADOS.map((_, l) => Array.from({ length: PASOS + 2 }, (__, i) => bocas[`p${l}-${i}`]));
  writeFileSync(`${sale}/combate.json`, JSON.stringify(info));
};
