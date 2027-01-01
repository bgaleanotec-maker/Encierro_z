// Duelos completos contra la máquina (modos/maquina.js) jugados por una persona simulada, sin pantalla y a toda velocidad.
// Sirve para cuadrar qué tan duro es cada rival. Uso: node tools/guerra/duelos-maquina.mjs [partidas] [nuevo|medio|bueno] [vuelta]
import { instalar } from '../../tests/juego/dom.mjs';
const [N, QUIEN, VUELTA] = [+process.argv[2] || 10, process.argv[3] || 'nuevo', +process.argv[4] || 0];
instalar({ W: 390, H: 844, url: 'http://localhost:8080/?app=1', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, pistaCubrirse: 9, nombre: 'Ana' }) } });
let reloj = 1e6; performance.now = () => reloj; const ints = []; const si = globalThis.setInterval; globalThis.setInterval = (f, ms) => { const o = { f, ms, t: reloj + ms }; ints.push(o); return o; }; globalThis.clearInterval = (o) => { const i = ints.indexOf(o); if (i >= 0) ints.splice(i, 1); };
await import('../../www/js/main.js');
const { G, aim, paso } = globalThis.__juego, V = await import('../../www/js/modos/versus.js'), M = await import('../../www/js/modos/maquina.js'), { coop } = await import('../../www/js/coop.js');
V.entrada.activa = false;
const nada = () => {}, grad = { addColorStop: nada }; G.ctx = new Proxy({ canvas: G.canvas }, { get: (o, k) => (k in o ? o[k] : /^create/.test(String(k)) ? () => grad : k === 'measureText' ? () => ({ width: 30 }) : nada), set: () => true }); // aquí no se ve nada: sin dibujar va diez veces más rápido
// temblor: error de la mira (rad); sigue: qué tan rápido la lleva; reac: s en reaccionar; anda: se mueve; cubre: se cubre si queda con poca vida
const H = { nuevo: { temblor: 0.030, sigue: 3.2, reac: 0.55, tol: 0.045, anda: 0.15, cubre: 0 }, medio: { temblor: 0.018, sigue: 5, reac: 0.38, tol: 0.03, anda: 0.55, cubre: 0.4 }, bueno: { temblor: 0.010, sigue: 8, reac: 0.26, tol: 0.022, anda: 0.85, cubre: 0.8 } }[QUIEN];
const w = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let sem = 7; Math.random = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
const arma = process.env.ARMA ? +process.env.ARMA : -1;
for (let n = 0; n < M.RIVALES.length; n++) {
  let gana = 0, seg = 0, caidas = 0, tiros = 0, primera = 0; const fallas = [];
  for (let k = 0; k < N; k++) {
    localStorage.setItem('sv.maquina.v1', JSON.stringify({ v: VUELTA, n, e: {}, p: 0 })); G.estado = 'titulo'; M.jugar('Ana');
    if (arma >= 0) { G.cur = arma; G.cambioK = 1; } else G.cur = [2, 2, 1, 2, 0, 2][(k + n) % 6];
    const t0 = reloj; let ry = 0, rp = 0, atras = [], esp = H.reac, mueve = 0, cubT = 0, oyo = 0;
    for (let i = 0; i < 60 * 330 && G.estado === 'juego'; i++) {
      reloj += 1000 / 60; const dt = 1 / 60; for (const o of ints.slice()) if (reloj >= o.t) { o.t = reloj + o.ms; o.f(); }
      const f = coop.jugadores.get('maquina'), yo = V.v.yo; if (!f) break;
      atras.push([f.x, f.z, f.vivo, f.cub]); if (atras.length > 14) atras.shift(); const [x, z, vivo, cub] = atras[0];
      const dx = x - yo.x, dz = z - yo.z, d = Math.hypot(dx, dz), ty = w(Math.atan2(dx, dz) - yo.off), tp = Math.atan2(1.15 - 1.6, d);
      ry += (-ry * 1.6 * dt) + (Math.random() - 0.5) * H.temblor * 1.05; rp += (-rp * 1.6 * dt) + (Math.random() - 0.5) * H.temblor * 1.05;
      if (cubT > 0) { cubT -= dt; aim.dragPitch = -1.0; } else { aim.dragYaw += w(ty + ry - aim.dragYaw) * Math.min(1, H.sigue * dt * 1.6); aim.dragPitch += (tp + rp - aim.dragPitch) * Math.min(1, H.sigue * dt * 1.6); }
      const sobre = Math.abs(w(aim.dragYaw - ty)) < H.tol && Math.abs(aim.dragPitch - tp) < H.tol * 1.4;
      esp = vivo && !cub ? Math.max(0, esp - dt) : H.reac; G.gatillo = yo.vivo && esp <= 0 && sobre && cubT <= 0 && (G.inv[G.cur].def.automatica || i % 14 < 5);
      if ((mueve -= dt) <= 0) { mueve = 0.5 + Math.random() * 1.4; V.v.mover = Math.random() < H.anda ? (Math.random() < 0.5 ? -1 : 1) : 0; }
      if (G.hp < 45 && yo.vivo && cubT <= 0 && Math.random() < H.cubre * dt * 1.2) cubT = 1.4;
      if (!yo.vivo && !oyo) { oyo = 1; } if (yo.muertes === 1 && !primera) primera = (reloj - t0) / 1000;
      paso(dt);
    }
    const r = G.modo ? G.modo.fin() : null, m = r ? M.alTerminar(r) : null; if (!m) { fallas.push(G.estado); continue; }
    if (m.gano) gana++; seg += (reloj - t0) / 1000; caidas += V.v.yo.muertes;
  }
  console.log(QUIEN.padEnd(6), M.RIVALES[n].id.padEnd(8), 'gana', String(Math.round(gana / N * 100)).padStart(3) + '%', 'dura', (seg / N).toFixed(0) + ' s', 'caídas', (caidas / N).toFixed(1), fallas.length ? 'SIN TERMINAR ' + fallas : '');
}
process.exit(0);
