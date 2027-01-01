// Partidas de Zombis en solitario jugadas por una persona simulada, sin pantalla: cuánto dura cada oleada, cuánto rato no pasa nada
// y dónde se acaba. Uso: node tools/destruccion/oleadas-solo.mjs [partidas] [nuevo|medio|bueno]
import { instalar } from '../../tests/juego/dom.mjs';
const [N, QUIEN] = [+process.argv[2] || 6, process.argv[3] || 'nuevo'];
instalar({ W: 390, H: 844, url: 'http://localhost:8080/?app=1', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, pistaCubrirse: 9, nombre: 'Ana' }) } });
let reloj = 1e6; performance.now = () => reloj;
await import('../../www/js/main.js');
const { G, aim, paso } = globalThis.__juego, g = await import('../../www/js/game.js'), Z = await import('../../www/js/enemies.js'), Cb = await import('../../www/js/combate.js');
const Me = await import('../../www/js/mejoras.js').catch(() => null);
const nada = () => {}, grad = { addColorStop: nada }; G.ctx = new Proxy({ canvas: G.canvas }, { get: (o, k) => (k in o ? o[k] : /^create/.test(String(k)) ? () => grad : k === 'measureText' ? () => ({ width: 30 }) : nada), set: () => true });
const H = { nuevo: { temblor: 0.030, sigue: 3.2, reac: 0.55, tol: 0.06 }, medio: { temblor: 0.018, sigue: 5, reac: 0.38, tol: 0.045 }, bueno: { temblor: 0.010, sigue: 8, reac: 0.26, tol: 0.03 } }[QUIEN];
const w = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let sem = 11; Math.random = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
const O = []; let fin = [], tot = 0, picos = [];
for (let k = 0; k < N; k++) {
  if (G.estado !== 'titulo') g.salir(); g.nuevaPartida(false); g.iniciarOleada(1); let ry = 0, rp = 0, esp = H.reac, el = null, t0 = reloj, antes = 1, tO = reloj, muerto = 0, cerca = 0, racha = [];
  for (let i = 0; i < 60 * 900 && G.estado === 'juego'; i++) {
    reloj += 1000 / 60; const dt = 1 / 60;
    if (Me && Me.estado.abierta && Me.estado.s > 1.2) Me.escoger(Math.floor(Math.random() * 3));
    const L = Z.enemigos.filter((e) => !e.muerto), v = L.slice().sort((a, b) => a.d - b.d)[0]; if (v !== el) { el = v; esp = H.reac; }
    const o = O[G.oleada] || (O[G.oleada] = { n: 0, s: 0, quieto: 0, hp: 0, golpes: 0, vidas: 0, max: 0 });
    if (G.oleada !== antes) { O[antes].n++; O[antes].s += (reloj - tO) / 1000; O[antes].hp += G.hp; tO = reloj; antes = G.oleada; }
    if (!L.length || v.d > 17) o.quieto += dt; o.max = Math.max(o.max, L.length); if (L.filter((e) => e.d < 6).length >= 3) cerca += dt;
    ry += (-ry * 1.6 * dt) + (Math.random() - 0.5) * H.temblor * 1.05; rp += (-rp * 1.6 * dt) + (Math.random() - 0.5) * H.temblor * 1.05;
    if (v) { const tp = Math.atan2(v.T.alto * 0.62 - 1.6, v.d); aim.dragYaw += w(v.a + ry - aim.dragYaw) * Math.min(1, H.sigue * dt * 1.6); aim.dragPitch += (tp + rp - aim.dragPitch) * Math.min(1, H.sigue * dt * 1.6);
      const s = Math.abs(w(aim.dragYaw - v.a)) < H.tol * Math.max(1, 5 / v.d) && Math.abs(aim.dragPitch - tp) < H.tol * Math.max(1.3, 6 / v.d); if (s) esp -= dt; G.gatillo = s && esp <= 0 && v.d < 20 && (G.inv[G.cur].def.automatica || i % 15 < 5); } else G.gatillo = false;
    if (i % 90 === 0) { const sirve = [2, 1, 3, 0].find((c) => G.inv[c] && (G.inv[c].cargador > 0 || G.inv[c].reserva > 0) && G.oleada >= G.inv[c].def.oleada); if (sirve !== undefined && sirve !== G.cur) g.cambiarArma(sirve); }
    if (G.hp < 45 && !Cb.C.curando && Cb.C.botiquines && !(v && v.d < 3)) Cb.empezarCura('botiquin');
    const hp = G.hp; paso(dt); if (G.hp < hp - 2) o.golpes++; if (G.caido && !muerto) { o.vidas++; muerto = 1; } if (!G.caido) muerto = 0;
  }
  fin.push(G.oleada); tot += (reloj - t0) / 1000; picos.push(cerca);
}
console.log(QUIEN, 'partida', (tot / N).toFixed(0) + ' s', 'termina en la oleada', fin.join(' '), '· s con 3 o más encima:', picos.map((x) => x.toFixed(0)).join(' '));
O.forEach((o, i) => { if (o && o.n) console.log('  oleada', i, 'dura', (o.s / o.n).toFixed(0) + ' s', 'sin nada cerca', (o.quieto / (o.n || 1)).toFixed(0) + ' s', 'golpes', (o.golpes / o.n).toFixed(1), 'caídas', (o.vidas / o.n).toFixed(1), 'a la vez', o.max); });
process.exit(0);
