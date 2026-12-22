// Cruces entre módulos en una partida de Guerra: sensores de puntería con el marco del mismo cuarto, botón Atrás
// mientras se reconecta, y granadas con la puntería por cuadro a distintos cuadros por segundo.
// Uso: node tests/guerra/cruces.mjs
import { ok, espera, hasta, todos, sala, empezar, aLaSala, sinErrores, fin } from './sala-worker.mjs';

const P = await sala(2), [A, B] = P;
const MANDA = `const manda = (t, a, b = 90, gm = 0) => (globalThis._wl[t] || []).forEach((f) => f({ alpha: a, beta: b, gamma: gm, absolute: t !== 'deviceorientation' })); const NOR = 'deviceorientation', ABS = 'deviceorientationabsolute'; `;

// ---------------------------------------------------------------- granadas a 15, 30, 60 y 90 cuadros
await empezar(P, { modo: 'todos', vidas: 0 });
let r = await A.js(`c.detener(true); const l = []; v.yo.invulT = 0;
  for (const fps of [15, 30, 60, 90]) { aim.dragYaw = 0; aim.dragPitch = 0; for (let i = 0; i < 5; i++) g.avanzar(1 / fps); Gr.inv.granadas = 2; Gr.lanzarRapido(); const o = Gr.objetos.find((x) => x.vivo); let p, n = 0; while (o.vivo && n++ < 999) { p = Math.hypot(o.x, o.z); g.avanzar(1 / fps); } l.push([+p.toFixed(2), +(n / fps).toFixed(2)]); }
  c.detener(false); return l;`);
ok(r.every((x) => Math.abs(x[0] - r[2][0]) < 0.3 && Math.abs(x[1] - 2.2) < 0.15), `la granada cae igual a 15, 30, 60 y 90 cuadros por segundo (metros, segundos: ${JSON.stringify(r)})`);
await aLaSala(P);

// ---------------------------------------------------------------- mismo cuarto y sensores
const SINC = `Cu.entendido(); Cu.sincronizar(); Cu.enMiLugar(); return 1;`;
await A.js(MANDA + `manda(NOR, 0); return 1;`); await espera(400);
await empezar(P, { modo: 'cuarto', vidas: 0, reglas: 'todos' });
await A.js(SINC); await B.js(SINC);
await hasta(A, `cu.fase === 'juego' && cu.empezo`, 2000);
const RUMBO = `return V.miRumbo() * 180 / Math.PI;`;
const r0 = await A.js(RUMBO);
await A.js(MANDA + `manda(NOR, 330); manda(ABS, 120); return 1;`); await espera(500);
const r1 = await A.js(RUMBO);
ok(Math.abs(r1 - r0 - 30) < 1, `mismo cuarto: girar 30° gira 30° en el marco de todos (${(r1 - r0).toFixed(1)}°)`);
await espera(1700); // el celular durmió (otra app) sin sensores y al volver habla primero la brújula
await A.js(MANDA + `manda(ABS, 200); manda(ABS, 200); manda(NOR, 300); manda(ABS, 170); return 1;`); await espera(500);
const r2 = await A.js(RUMBO);
ok(Math.abs(r2 - r0 - 60) < 1, `vuelve de otra app 30° más girado: sigue sincronizado con los demás (${(r2 - r0).toFixed(1)}° desde el comienzo, deben ser 60)`);
await aLaSala(P);

// ---------------------------------------------------------------- Atrás mientras se reconecta
await empezar(P, { modo: 'todos', vidas: 0 });
r = await B.js(`const { atras } = await imp('atras.js'), S = await imp('screens.js'); coop.alAnfitrionCallado(true); const e = G.estado, uno = atras(), p1 = S.pantallaActual(); coop.alAnfitrionCallado(false); return { e, uno, p1, e2: G.estado };`);
ok(r.e === 'pausa' && r.uno && r.p1 === 'pPausa' && r.e2 === 'pausa', `reconectando con el anfitrión: Atrás abre la pausa, con Salir a la mano (${r.p1})`);
await sinErrores(P);
await fin();
