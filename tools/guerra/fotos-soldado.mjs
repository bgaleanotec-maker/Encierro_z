// Fotos del soldado para la presentación y el final cuando el celular no puede con el 3D: tres poses con fondo
// transparente. Quedan en SALE/soldado-0..2.png; tools/guerra/fotos-soldado.py las junta en www/modelos/fotos/soldados.webp
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const { createCanvas } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
export default async (E) => {
  const { V, Co, G } = E, Av = await E.imp('avatares.js'), W3 = await E.imp('world.js'), co = Co.coop; co.myId = 'yo'; co.nombre = 'A'; co.jugadores.clear(); co.jugadores.set('b', E.ficha('b', 'B', 0, 5)); co.enPartida = true; co.modoPartida = 'todos';
  V.empezar({ modo: 'todos', en: '', vidas: 3, salidas: { yo: [0, -5], b: [0, 5] }, colores: { yo: 2, b: 3 }, tiempo: 300 }); await E.cuadro(false);
  const q = 2, c = createCanvas(E.W * q, E.H * q), x = c.getContext('2d'), sale = process.argv[3]; let n = 0;
  for (const rel of [-0.42, 0.42, 0.12]) {
    const f = { id: 'f' + n, ca: 0, d: 2.5, vis: false, o3: { color: '#e8e2d2', nombre: '', hp: 100, frente: true, rel, vx: 0, vz: 0, lado: 1, flash: false, muerto: false, tm: 0, inv: false, t: 1.2, paso: 0, golpe: false, senal: '', cub: 0 } };
    W3.ponerCamara(0, -0.29, E.W, E.H, 70 * Math.PI / 180, 0, 0); Av.maquetar(f, 0, 2.5); x.setTransform(q, 0, 0, q, 0, 0);
    for (let i = 0; i < 3; i++) { x.clearRect(0, 0, E.W, E.H); f.o3.t += 0.02; Av.capaAvatar.cuadro([f], q); Av.capaAvatar.pintar(x, f); }
    console.log(JSON.stringify({ sx: f.sx, sy: f.sy, u: f.u })); writeFileSync(`${sale}/soldado-${n++}.png`, c.toBuffer('image/png'));
  }
};
