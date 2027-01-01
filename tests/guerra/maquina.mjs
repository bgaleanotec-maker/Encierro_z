// Guerra contra la máquina: un duelo completo, la pausa lo detiene, el avance queda guardado, y el rival se ve siempre.
import { instalar } from '../juego/dom.mjs';
instalar({ W: 390, H: 844, url: 'http://localhost:8080/?app=1', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, pistaCubrirse: 9, nombre: 'Ana' }) } });
let mal = 0; const ok = (c, m) => { console.log(`  ${c ? '✓' : '✗'} ${m}`); if (!c) mal++; };
let reloj = 1e6; performance.now = () => reloj; const ints = [];
globalThis.setInterval = (f, ms) => { const o = { f, ms, t: reloj + ms }; ints.push(o); return o; }; globalThis.clearInterval = (o) => { const i = ints.indexOf(o); if (i >= 0) ints.splice(i, 1); };
await import('../../www/js/main.js');
const { G, aim, paso } = globalThis.__juego, V = await import('../../www/js/modos/versus.js'), M = await import('../../www/js/modos/maquina.js'), { coop } = await import('../../www/js/coop.js');
const g = await import('../../www/js/game.js'), Av = await import('../../www/js/avatares.js');
V.entrada.activa = false;
const nada = () => {}, grad = { addColorStop: nada }; G.ctx = new Proxy({ canvas: G.canvas }, { get: (o, k) => (k in o ? o[k] : /^create/.test(String(k)) ? () => grad : k === 'measureText' ? () => ({ width: 30 }) : nada), set: () => true });
let sem = 7; Math.random = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
const w = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const tic = () => { reloj += 1000 / 60; for (const o of ints.slice()) if (reloj >= o.t) { o.t = reloj + o.ms; o.f(); } paso(1 / 60); };
/** Apunta al pecho del rival y dispara (k: 1 perfecto, 0 no dispara). */
function jugar(seg, dispara, hasta) {
  for (let i = 0; i < 60 * seg && G.estado === 'juego'; i++) {
    const f = coop.jugadores.get('maquina'), yo = V.v.yo; if (!f) return;
    const dx = f.x - yo.x, dz = f.z - yo.z; aim.dragYaw = w(Math.atan2(dx, dz) - yo.off); aim.dragPitch = Math.atan2(1.15 - 1.6, Math.hypot(dx, dz));
    G.gatillo = !!(dispara && f.vivo && yo.vivo && (G.inv[G.cur].def.automatica || i % 14 < 5)); tic(); if (hasta && hasta()) return;
  }
}
console.log('Contra la máquina');
ok(M.RIVALES.length === 6 && M.avance().n === 0, 'seis rivales y se empieza por el primero');
M.jugar('Ana'); G.cur = 2;
ok(G.estado === 'juego' && coop.s && coop.s.local && coop.jugadores.has('maquina'), 'el duelo arranca de una, sin red ni sala');
ok(Av.capaAvatar.seVen === true, 'en Guerra el cuerpo del rival se ve aunque el lugar tenga algo delante');
jugar(6, false);
const f = coop.jugadores.get('maquina'); ok(Math.hypot(f.x - V.v.yo.x, f.z - V.v.yo.z) > 1, 'el rival está en la arena');
{ // pausa
  const a = JSON.stringify([f.x, f.z, V.v.t ?? V.v.quedan ?? 0, G.hp]); g.pausar(); for (let i = 0; i < 240; i++) tic();
  ok(JSON.stringify([f.x, f.z, V.v.t ?? V.v.quedan ?? 0, G.hp]) === a, 'en pausa el rival no se mueve ni dispara'); g.seguir(); ok(G.estado === 'juego', 'al seguir, el duelo continúa');
}
jugar(300, true); let fin = G.modo ? G.modo.fin() : null; const r = M.alTerminar(fin);
ok(r && r.gano, 'con buena puntería se gana');
ok(M.avance().n === 1 && JSON.parse(localStorage.getItem('sv.maquina.v1')).n === 1, 'pasa al segundo rival y queda guardado');
M.salir(); g.salir && g.salir(); ok(!coop.s && Av.capaAvatar.seVen !== true, 'al salir se cierra el duelo y Zombis vuelve a tapar como siempre');
G.estado = 'titulo'; M.jugar('Ana'); G.cur = 2; jugar(300, false); fin = G.modo ? G.modo.fin() : null; const p = M.alTerminar(fin);
ok(p && !p.gano && M.avance().n === 1, 'sin disparar se pierde y no se retrocede de rival');
ok(JSON.parse(localStorage.getItem('sv.maquina.v1')).p === 1, 'perder cuenta: la revancha afloja un poco');
localStorage.setItem('sv.maquina.v1', '{roto'); ok(M.avance().n === 0, 'un avance dañado no rompe nada');
console.log(mal ? `\n${mal} FALLARON` : '\nTodo bien'); process.exit(mal ? 1 : 0);
