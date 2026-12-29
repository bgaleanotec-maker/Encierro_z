// Guerra a distancia: el tiro da en el soldado que se ve, también si camina, y donde no hay nadie no quita vida.
// Si los dos están juntos y le disparan a la persona que ven por la cámara, el juego dice que el blanco es el soldado.
// Uso: node tests/guerra/punteria.mjs
import { ok, espera, hasta, todos, sala, empezar, sinErrores, fin } from './sala-worker.mjs';

const quieto = 'bot.on = false; V.mover(0); v.yo.invulT = 0; Cb.curarTodo(); G.hp = 100; ';
const P = await sala(2), [A, B] = P, ids = await todos(P, 'return coop.myId;');
await empezar(P, { modo: 'todos', vidas: 0, tiempo: 300 });
await A.js(`${quieto} v.yo.x = 0; v.yo.z = -5; return 1;`); await B.js(`${quieto} v.yo.x = -3; v.yo.z = 4; return 1;`); await espera(500);
// apunta a lo que se dibuja (no a la posición que manda el otro) y aprieta el gatillo de verdad
const PRE = `const W = await imp('world.js'), f = coop.jugadores.get('${ids[1]}');
  const lleva = (x, y) => { aim.dragYaw += Math.atan((x - W.cam.cx) / W.cam.focal); aim.dragPitch -= Math.atan((y - W.cam.cy) / W.cam.focal); };
  const listo = () => { G.inv[G.cur].cargador = 12; G.recargaT = -1; G.fuegoCd = 0; G.inv[G.cur].bloom = 0; G.apuntando = true; G.ads = 1; };
  const tiro = async () => { listo(); G.gatillo = true; await espera(40); G.gatillo = false; };`;
await A.js('apuntar(coop.jugadores.get(' + JSON.stringify(ids[1]) + '), 1.1); await espera(300); return 1;');
await B.js('v.yo.invulT = 0; v.yo.invulHasta = 0; return 1;'); await espera(300);

const r = await A.js(`${PRE} let puntos = []; for (let i = 0; i < 12; i++) { lleva((f.bx0 + f.bx1) / 2, (f.by0 + f.by1) / 2); await espera(35); } puntos = [Math.abs((f.bx0 + f.bx1) / 2 - W.cam.cx), f.u]; await tiro(); await espera(400); return { puntos };`);
let hp = await B.js('return G.hp;');
ok(hp < 100 && r.puntos[0] < 0.2 * r.puntos[1], `quieto: la mira sobre el soldado le da (vida ${Math.round(hp)})`);

// camina sin parar de un lado a otro: seis tiros sobre el soldado que se ve
await B.js(`${quieto} globalThis.paseo = setInterval(() => { Cb.curarTodo(); v.yo.invulT = 0; V.mover(v.yo.x > 2 ? (globalThis.lado = -1) : v.yo.x < -2 ? (globalThis.lado = 1) : globalThis.lado || 1); }, 30); globalThis.golpes = 0; const r0 = G.hp; globalThis.previo = 100; setInterval(() => { if (G.hp < globalThis.previo) globalThis.golpes++; globalThis.previo = G.hp = 100; }, 4); return r0;`);
await espera(600);
const mov = await A.js(`${PRE} const x0 = f.x; let rec = 0, x = f.x; for (let n = 0; n < 6; n++) { for (let i = 0; i < 14; i++) { lleva((f.bx0 + f.bx1) / 2, (f.by0 + f.by1) / 2); rec += Math.abs(f.x - x); x = f.x; await espera(20); } await tiro(); await espera(260); } return { rec };`);
await espera(300);
const golpes = await B.js('return globalThis.golpes;');
ok(mov.rec > 1 && golpes >= 5, `caminando (${mov.rec.toFixed(1)} m): ${golpes} de 6 tiros sobre el soldado le dan`);

// el sitio donde estaba, ya vacío, y un punto cualquiera
await B.js('globalThis.golpes = 0; return 1;');
await A.js(`${PRE} for (let n = 0; n < 5; n++) { await espera(120); lleva(W.cam.cx + (f.bx0 + f.bx1) / 2 - W.cam.cx + (n % 2 ? 1 : -1) * 0.9 * f.u, (f.by0 + f.by1) / 2); await espera(60);
  if (Math.abs((f.bx0 + f.bx1) / 2 - W.cam.cx) > 0.45 * f.u) await tiro(); await espera(260); } return 1;`);
await espera(300);
const falsos = await B.js('return globalThis.golpes;');
ok(falsos === 0, `cinco tiros a menos de un metro de él, sin nadie ahí: ninguno quita vida (${falsos})`);

// los dos en el mismo cuarto, pero en una sala A distancia: por la cámara se ve a la persona de verdad y el blanco es el soldado
await B.js(`clearInterval(globalThis.paseo); ${quieto} globalThis.golpes = 0; return 1;`);
const junto = await A.js(`${PRE} camara.activa = true; const Esc = await imp('escenarios.js'), { t } = await imp('i18n.js'); Esc.elegir('casa', { temporal: true });
  const aviso = () => { const e = el('aviso'); return e.classList.contains('ver') ? e.textContent : ''; };
  el('aviso').classList.remove('ver'); const dicho = []; // la persona está a un lado del soldado, a la vista
  for (let n = 0; n < 5; n++) { lleva(f.sx + 2.4 * f.u, f.sy - 1.1 * f.u); await espera(60); await tiro(); await espera(260); dicho.push(aviso()); }
  return { se: Esc.verCamara(), dicho, espero: t('vs.noPersona', { jugador: f.nombre }), sala: t('modo.remoto.x') }; `);
await espera(300);
ok(await B.js('return globalThis.golpes;') === 0, 'dispararle a la persona que se ve por la cámara no le quita vida en A distancia');
ok(junto.se && !junto.dicho[2] && junto.dicho[4] === junto.espero && /J1/.test(junto.espero), `y al cuarto tiro el juego lo dice: «${junto.dicho[4]}»`);
const bien = await A.js(`${PRE} el('aviso').classList.remove('ver'); for (let n = 0; n < 5; n++) { for (let i = 0; i < 8; i++) { lleva((f.bx0 + f.bx1) / 2, (f.by0 + f.by1) / 2); await espera(20); } await tiro(); await espera(260); } return el('aviso').classList.contains('ver') ? el('aviso').textContent : '';`);
await espera(300);
ok(await B.js('return globalThis.golpes;') >= 4 && bien !== junto.espero, 'apuntándole al soldado sí le da, y sin aviso');
await sinErrores(P);
await fin(P);
