// Las reglas del duelo A distancia (modos/versus.js, REGLAS_DUELO): van encendidas la distancia y el escudo; apagadas todo
// queda como antes; cada una va sola sin tocar las otras; las manda el anfitrión; con 3 jugadores no aplican.
// Uso: node tests/guerra/reglas-duelo.mjs
import { ok, espera, hasta, todos, sala, empezar, aLaSala, sinErrores, fin } from './sala-worker.mjs';

const D = `const D = await imp('destruccion/index.js'), Ob = await imp('destruccion/objetos.js'), W = (await imp('weapons.js')).WEAPONS, S = (await imp('screens.js')); `;
const ver = `${D} const f = Array.from(coop.jugadores.values())[0], armas = {};
  for (const id of ['escopeta', 'rifle', 'magnum']) { G.cur = 0; G.cambioK = 1; const app = G.ui && G.ui.app; if (G.ui) G.ui.app = () => {}; g.cambiarArma(W.findIndex((w) => w.id === id)); if (G.ui) G.ui.app = app; armas[id] = G.inv[G.cur].def.id === id; }
  G.cur = 0; D.capa.arena(v.partida, 0, null, v.rd.cerca);
  return { d: Math.round(Math.hypot(v.yo.x - f.x, v.yo.z - f.z)), armas, rd: Object.assign({}, v.rd), cosas: Ob.lista.map((o) => [o.x, o.z]), yo: [v.yo.x, v.yo.z] };`;
const poner = (P, r) => P[0].js(`Object.assign(V.REGLAS_DUELO, { cerca: false, armas: false, escudo: false }, ${JSON.stringify(r)}); return 1;`);
/** B recién reaparecido dispara: ¿sigue protegido, y qué ve A? Al final A le pega: ¿le quita vida? */
async function escudo(P) {
  const [A, B] = P;
  await B.js('bot.on = false; V.mover(0); G.hp = 100; v.yo.invulT = 1.6; v.yo.invulHasta = performance.now() + 1600; return 1;'); await espera(260);
  const antes = await A.js('return Array.from(coop.jugadores.values())[0].inv;');
  await B.js('aim.dragPitch = 1; await espera(40); G.fuegoCd = 0; G.recargaT = -1; G.gatillo = true; await espera(60); G.gatillo = false; return 1;'); await espera(130);
  const despues = await A.js('return Array.from(coop.jugadores.values())[0].inv;');
  await A.js(`Co.enviarA(Array.from(coop.jugadores.keys())[0], { t: 'hit', d: 20, h: 0, z: 'cuerpo', w: 'pistola', pt: v.partida }); return 1;`); await espera(120);
  return { antes, despues, hp: await B.js('return Math.round(G.hp);') };
}

const P = await sala(2), [A, B] = P; // A tiene la app; B entró por el enlace
ok(JSON.stringify(await A.js('return V.REGLAS_DUELO;')) === '{"cerca":true,"armas":false,"escudo":true}', 'van encendidas la distancia y el escudo, y las armas del invitado quedan igual');
for (const [nombre, r] of [['las tres apagadas', {}], ['solo de cerca', { cerca: true }], ['solo las armas', { armas: true }], ['solo el escudo', { escudo: true }], ['las tres', { cerca: true, armas: true, escudo: true }]]) {
  await poner(P, r); await empezar(P, { modo: 'todos', vidas: 3, tiempo: 300 });
  const [a, b] = await todos(P, ver), lejos = r.cerca ? 12 : 20;
  ok(a.d === lejos && b.d === lejos, `${nombre}: salen a ${a.d} m`);
  ok(a.armas.rifle && a.armas.magnum && b.armas.escopeta && b.armas.rifle === !!r.armas && b.armas.magnum === !!r.armas, `${nombre}: quien entró por el enlace ${b.armas.rifle ? 'lleva' : 'no lleva'} rifle y magnum`);
  ok(JSON.stringify(a.cosas) === JSON.stringify(b.cosas) && a.cosas.length === 8, `${nombre}: barriles y muros en el mismo sitio en los dos`);
  const junto = Math.min(...a.cosas.map(([x, z]) => Math.min(...[a.yo, b.yo].map((q) => Math.hypot(q[0] - x, q[1] - z)))));
  ok(junto > 2.6, `${nombre}: nadie sale al alcance de un barril (el más cercano, a ${junto.toFixed(1)} m)`);
  const e = await escudo(P);
  ok(e.antes === true && e.despues === !r.escudo && (r.escudo ? e.hp < 100 : e.hp === 100), `${nombre}: ${r.escudo ? 'al disparar pierde el escudo y ya se le puede dar' : 'dispara y sigue protegido'} (vida ${e.hp})`);
  // al volver a la vida
  await B.js('v.yo.invulT = 0; v.ultimoAtacante = Array.from(coop.jugadores.keys())[0]; v.ultimoArma = "pistola"; v.ultimoT = performance.now(); g.matarJugador(); return 1;');
  await hasta(B, 'v.yo.vivo', 5500);
  const R = await B.js('return { r: Math.hypot(v.yo.x, v.yo.z), i: v.yo.invulT };');
  ok(r.cerca ? R.r > 5.5 && R.r < 6.5 : R.r > 8.5 && R.r < 11.5, `${nombre}: reaparece a ${R.r.toFixed(1)} m del centro`);
  // recién vuelto de verdad (no puesto a mano): si dispara, también se le va el brillo del escudo en su pantalla
  const dicho = await B.js("return el('aviso').textContent;");
  const br = await B.js(`const an = Cb.invulnerable() || G.modo.invulnerable(); aim.dragPitch = 1; await espera(30); G.fuegoCd = 0; G.recargaT = -1; G.cambioK = 1; G.gatillo = true; await espera(60); G.gatillo = false; await espera(40); return [an, Cb.invulnerable() || G.modo.invulnerable()];`);
  ok(br[0] === true && br[1] === !r.escudo, `${nombre}: al volver tiene escudo y, si dispara, en su pantalla ${br[1] ? 'sigue' : 'se va'}`);
  ok(/escudo/.test(dicho) === !!r.escudo, `${nombre}: el letrero al volver dice «${dicho}»`);
  await aLaSala(P);
}
// el invitado no puede encenderlas por su cuenta
await poner(P, {}); await B.js('Object.assign(V.REGLAS_DUELO, { cerca: true, armas: true, escudo: true }); return 1;');
await empezar(P, { modo: 'todos', vidas: 3 });
ok((await B.js(ver)).rd.armas === false, 'las reglas las manda el anfitrión, no el celular del invitado');
await aLaSala(P); await sinErrores(P);

const T = await sala(3); await poner(T, { cerca: true, armas: true, escudo: true }); await empezar(T, { modo: 'todos', vidas: 3 });
const t = await todos(T, 'return [Math.round(Math.hypot(v.yo.x, v.yo.z)), v.rd.cerca || v.rd.armas || v.rd.escudo];');
ok(t.every((x) => x[0] === 10 && x[1] === false), 'con 3 jugadores todo sigue como hoy');
await sinErrores(T);
fin();
