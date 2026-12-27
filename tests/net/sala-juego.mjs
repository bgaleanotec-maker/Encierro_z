// Salas de verdad (tres páginas simuladas sobre ?net=local): quién decide el fin, vidas del anfitrión, pausas largas,
// "Estoy listo", entrar y arrepentirse, y mensajes de juego falsos en Zombis y en Guerra.
// Uso: node tests/net/sala-juego.mjs
import { Worker } from 'node:worker_threads';
let fallos = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fallos++; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ws = [];
function lanzar(url) {
  const w = new Worker(new URL('../juego/v2-invitado-worker.mjs', import.meta.url), { workerData: { url }, resourceLimits: { maxOldGenerationSizeMb: 512 } });
  ws.push(w);
  let n = 0; const pend = new Map();
  const listo = new Promise((r) => w.on('message', (m) => { if (m.listo) r(); else { pend.get(m.id)(m.r); pend.delete(m.id); } }));
  const js = (codigo) => new Promise((r) => { const id = ++n; pend.set(id, r); w.postMessage({ id, js: IMP + codigo }); })
    .then((x) => { if (x && x.error) ok(false, 'error en la página: ' + x.error.split('\n').slice(0, 2).join(' ')); return x; });
  return { listo, js };
}
const IMP = `const Co = await c.imp('coop.js'), Zo = await c.imp('modos/zonas.js'), V = await c.imp('modos/versus.js'), Cb = await c.imp('combate.js'), g = await c.imp('game.js'), Z = await c.imp('enemies.js'); const G = c.G, coop = Co.coop; `;
async function hasta(p, expr, ms, que) { const t = Date.now(); let r; for (;;) { r = await p.js(`return ${expr};`); if (r || Date.now() - t > ms) break; await espera(60); } if (!r) console.log('    (se agotó el tiempo: ' + (que || expr) + ')'); return !!r; }
const morir = `Cb.C.respawnT = 0; Cb.C.invulT = 0; Zo.z.invulT = 0; G.caido = false; Cb.C.vidas = 1; G.hp = 1; g.danarJugador(50, { fuente: 'zombi', tipo: 'walker' });`;
const quieto = `Z.limpiar(); g.G.porGenerar = 0;`; // sin zombis: solo pasa lo que hace la prueba

const A = lanzar('http://localhost:8080/?net=local'); await A.listo;
const cod = await A.js(`c.el('btnCoop').click(); c.el('inNombre').value = 'Brian'; c.el('formNombre').dispatch('submit'); for (let i = 0; i < 50 && c.el('pSala').hidden; i++) await c.espera(50); return c.el('salaCodigo').textContent;`);
const entrar = (n) => `c.el('inNombre').value = '${n}'; c.el('formNombre').dispatch('submit'); for (let i = 0; i < 60 && c.el('pSala').hidden; i++) await c.espera(50); return !c.el('pSala').hidden;`;

// ---------------------------------------------------------------- entrar
const B = lanzar(`http://localhost:8080/?sala=%20${cod.toLowerCase()}%20&net=local`), M = lanzar(`http://localhost:8080/?sala=${cod}&net=local`);
await Promise.all([B.listo, M.listo]);
let r = await B.js(`const b = c.el('formNombre'); c.el('inNombre').value = 'Ana'; b.dispatch('submit'); const des = c.el('btnNombreOk').disabled; c.el('btnNombreVolver').click(); await c.espera(700);
  return { des, sala: !c.el('pSala').hidden, titulo: !c.el('pTitulo').hidden, s: !!coop.s };`);
ok(r.des && !r.sala && r.titulo && !r.s, 'tocar Entrar bloquea el botón; si se devuelve antes de entrar, la sala no aparece después sola');
ok(await A.js(`await c.espera(200); return Co.lista().length;`) === 1, 'y el anfitrión no queda con un jugador fantasma');
r = await B.js(`const S = await c.imp('screens.js'); await Promise.allSettled([Co.unirse(' ${cod.toLowerCase()} ', 'Ana'), Co.unirse('${cod}', 'Ana')]); await c.espera(400); return { n: Co.lista().length, id: coop.myId };`);
ok(r.n === 2 && await A.js(`return Co.lista().length;`) === 2, 'código en minúsculas y con espacios, y doble toque: entra una sola vez');
await M.js(entrar('Malo'));
await espera(200);

// ---------------------------------------------------------------- sala de espera: opciones falsas y "listo"
await M.js(`Co.enviar({ t: 'sala', modo: 'todos', max: 99, vidas: 1 }); Co.enviar({ t: 'start', modo: 'todos' }); return 1;`); await espera(200);
r = await B.js(`return { m: coop.modo, max: coop.max, e: G.estado };`);
ok(r.m === 'zonas' && r.max === 8 && r.e === 'titulo', 'un invitado no puede cambiar la sala ni empezar la partida de los demás');
ok(await A.js(`return G.estado;`) === 'titulo', 'ni la del anfitrión');

const empezar = async (modo, extra = '') => {
  await A.js(`Co.volverASala(); g.salir(); return 1;`); await B.js(`Co.volverASala(); g.salir(); return 1;`); await M.js(`Co.volverASala(); g.salir(); return 1;`);
  await A.js(`Co.configurar({ modo: '${modo}', vidas: 3${extra} }); return Co.empezar();`);
  for (const p of [A, B, M]) await hasta(p, `G.estado === 'juego'`, 3000);
  await espera(250);
  for (const p of [A, B, M]) await p.js(quieto + 'return 1;');
};

// ---------------------------------------------------------------- Zombis: quién decide el fin
await empezar('zonas');
await A.js(morir.replace('vidas = 1', 'vidas = 3') + `return 1;`);
await M.js(morir + 'return 1;'); await B.js(morir + 'return 1;');
await espera(300);
r = await A.js(`return { e: G.estado, resp: Cb.reapareciendo(), v: Cb.C.vidas };`);
ok(r.e === 'juego', `el anfitrión está reapareciendo con ${r.v} vidas y caen los otros dos: la partida sigue`);
ok(await hasta(A, `!G.caido`, 4000), 'y el anfitrión reaparece');

// el invitado cree que todos cayeron (el aviso de que levantaron al otro viene en camino)
await empezar('zonas');
await B.js(`for (const f of coop.jugadores.values()) { f.caido = true; f.alive = false; } ` + morir + 'return 1;');
await espera(500);
r = await B.js(`return { e: G.estado, c: G.caido };`);
ok(r.e === 'juego' && r.c, `un invitado que cae y cree que ya no queda nadie espera al anfitrión (${r.e})`);
await A.js(`for (let i = 0; i < 5; i++) G.red.onKill('walker'); return 1;`); await espera(300);
r = await B.js(`return { e: G.estado, c: G.caido };`);
ok(r.e === 'juego' && !r.c, 'y vuelve cuando el equipo suma 5 bajas');
await B.js(morir + 'return 1;'); await M.js(morir + 'return 1;'); await espera(150); await A.js(morir + 'return 1;');
ok((await Promise.all([A, B, M].map((p) => hasta(p, `G.estado === 'fin'`, 2500)))).every(Boolean), 'cuando caen todos, termina para los tres');

// el último en pie se va
await empezar('zonas');
await A.js(morir + 'return 1;'); await B.js(morir + 'return 1;'); await espera(300);
ok(await A.js(`return G.estado;`) === 'juego', 'queda uno en pie: la partida sigue');
await A.js(`Zo.z.esperaPausados = 900; return 1;`); await M.js(`g.pausar(); return 1;`); await espera(500);
ok(await A.js(`return G.estado;`) === 'juego', 'pausa corta del último en pie: lo esperan');
ok(await hasta(A, `G.estado === 'fin'`, 2500) && await hasta(B, `G.estado === 'fin'`, 1500), 'pausa larga del último en pie: la partida termina en vez de esperarlo sin fin');
await A.js(`Zo.z.esperaPausados = Zo.ESPERA_PAUSADOS_MS; return 1;`);

// mensajes falsos en Zombis
await empezar('zonas');
await A.js(`Zo.z.q = 500; return 1;`);
await M.js(`for (let i = 0; i < 100; i++) Co.enviar({ t: 'kill' }); Co.enviar({ t: 'victoria' }); Co.enviar({ t: 'zona-ok', n: 1 }); Co.enviar({ t: 'zona-start', n: 5, q: 1 }); Co.enviar({ t: 'revive', id: 'host' });
  Co.enviar('{"t":"state","hp":1e999,"kills":1e999,"score":1e999,"alive":true,"weapon":{"x":1}}'); Co.enviar({ t: 'state', hp: 'x', kills: null }); return 1;`);
await espera(200);
r = await A.js(`return { k: Zo.z.k, n: Zo.z.n, e: G.estado, eq: G.red.puntosCompanero() };`);
ok(r.k <= 30 && r.n === 1 && r.e === 'juego', `100 bajas falsas de golpe: cuentan ${r.k}, la zona no se salta`);
ok(Number.isFinite(r.eq), 'puntos y vida imposibles no dañan el marcador');
r = await B.js(`return { n: Zo.z.n, e: G.estado };`);
ok(r.n === 1 && r.e === 'juego', 'victoria, zona y fin falsos de un invitado no afectan a otro invitado');

// "listo" antes que el anfitrión
await A.js(`g.finPartida(); return 1;`); await hasta(B, `G.estado === 'fin'`, 2000); await hasta(M, `G.estado === 'fin'`, 2000);
await B.js(`Co.volverASala(); g.salir(); Co.ponerListo(true); return 1;`); await espera(150);
await A.js(`Co.volverASala(); g.salir(); return 1;`); await espera(200);
ok(await A.js(`return Co.lista().find((p) => p.nombre === 'Ana').listo;`), 'un invitado que vuelve a la sala y se marca listo antes que el anfitrión sigue listo');
ok(await M.js(`return Co.lista().find((p) => p.nombre === 'Ana').listo;`), 'y los demás también lo ven listo');

// ---------------------------------------------------------------- Guerra: mensajes falsos
await empezar('todos');
const idB = await B.js(`return coop.myId;`);
await M.js(`for (let i = 0; i < 40; i++) Co.enviar({ t: 'frag', by: coop.myId, v: '${idB}', k: 'z' + i, w: 'pistola', l: 0 });
  Co.enviar({ t: 'frag', by: coop.myId, v: 'host', k: 'h', l: 0 }); Co.enviar({ t: 'vfin', razon: 'limite', tabla: [null, { id: coop.myId, frags: 99 }] }); return 1;`);
await espera(200);
r = await A.js(`const f = Co.ficha('${idB}'), y = V.v.yo; return { e: G.estado, m: f.muertes, vi: f.vidas, yo: y.muertes, fin: V.v.terminado, malo: Co.otros().find((p) => p.nombre === 'Malo').frags };`);
ok(r.e === 'juego' && !r.fin && r.m === 0 && r.vi === 3 && r.yo === 0 && r.malo === 0, 'un invitado no puede declarar muerto a otro, sumarse bajas ni terminar la partida');
await A.js(`return Co.configurar({}), 1;`);
await M.js(`for (let i = 0; i < 40; i++) Co.enviar({ t: 'frag', by: '${idB}', v: coop.myId, k: 'q' + i, w: 'pistola', l: 5 }); return 1;`); await espera(200);
r = await A.js(`return { fr: Co.ficha('${idB}').frags, fin: V.v.terminado, e: G.estado };`);
ok(r.fr <= 3 && !r.fin, `regalar 40 bajas diciendo que aún le quedan vidas: solo cuentan las ${r.fr} vidas que tenía`);

await empezar('todos', '');
r = await B.js(`V.v.yo.invulT = 0; G.hp = 100; return 1;`);
await M.js(`for (let i = 0; i < 30; i++) Co.enviarA('${idB}', { t: 'hit', d: 0, z: 'granada', w: 'granada' }); Co.enviarA('${idB}', '{"t":"hit","d":1e999,"w":"pistola"}'); Co.enviarA('${idB}', { t: 'hit', d: 250, w: 'laser' }); Co.enviarA('${idB}', { t: 'hit', d: -50, w: 'pistola' }); Co.enviarA('${idB}', { t: 'hit', d: 'a', w: '__proto__' }); return 1;`);
await espera(200);
r = await B.js(`return { hp: G.hp, vivo: V.v.yo.vivo };`);
ok(r.hp === 100 && r.vivo, `daño infinito, negativo o de un arma inventada: no hace nada (vida ${r.hp})`);
r = await B.js(`const f = { vivo: true }; const x = []; for (let i = 0; i < 12; i++) x.push(V.impactoValido('j7', f, { d: 100, w: 'granada', z: 'granada' }, 0)); return { n: x.filter((y) => !y).length, cuarto: V.impactoValido('j8', { vivo: true }, { d: 40, b: 48, w: 'pistola' }, 0) };`);
ok(r.n === 5, `granadas: ${r.n} seguidas (las que caben en la mano) y no infinitas`);
ok(r.cuarto === 'dano', 'guerra en el cuarto: el daño base no puede traer ya sumada la cabeza');
await M.js(`Co.enviar('{"t":"ps","x":1e999,"z":-1e999,"a":1e999,"p":"x","hp":-5,"v":1,"i":0,"s":1e9,"l":77}'); return 1;`); await espera(60);
r = await A.js(`const f = Co.otros().find((p) => p.nombre === 'Malo'); return { x: f.tx, z: f.tz, a: f.ta, v: f.vidas, hp: f.hp };`);
ok(Math.abs(r.x) <= 15 && Math.abs(r.z) <= 15 && Number.isFinite(r.a) && r.v <= 3, `posición, giro y vidas imposibles se recortan (${JSON.stringify(r)})`);
await M.js(`for (let i = 0; i < 50; i++) Co.enviar({ t: 'gr', k: 'granada', x: 1, y: 0, z: 1, vx: 1, vy: 1, vz: 1, f: 2 }); Co.enviar('{"t":"gr","x":1e999,"y":1,"z":1,"vx":1e999,"vy":1,"vz":1,"f":1e999}'); Co.enviar({ t: 'gr' }); Co.enviar({ t: 'cs', k: 'ya' }); for (let i = 0; i < 20; i++) Co.enviar({ t: 'ping' }); return 1;`); await espera(300);
r = await A.js(`const Gr = await c.imp('granadas.js'); return { e: G.estado, err: c.errores.map(String) };`);
ok(r.e === 'juego' && !r.err.length, 'granadas y avisos falsos no rompen nada ' + (r.err[0] || ''));

// ---------------------------------------------------------------- mismo cuarto: el que faltaba se va
await empezar('cuarto');
const alLugar = `const Cu = await c.imp('modos/guerra-cuarto.js'); const Det = await c.imp('deteccion/personas.js'), v = document.getElementById('cam');
  v.videoWidth = 400; v.videoHeight = 800; globalThis.createImageBitmap = async () => ({ close() {} }); (await c.imp('camera.js')).camara.activa = true; // cámara simulada, con alguien delante
  Det.ponerFabrica(() => ({ detectar: async () => [{ x: 60, y: 90, w: 40, h: 150, score: 0.9 }] }));
  Cu.entendido(); for (let i = 0; i < 60 && !Cu.loVeo(); i++) await new Promise((r) => setTimeout(r, 50));
  Cu.sincronizar(); Cu.enMiLugar(); return Cu.cu.fase;`;
await A.js(alLugar); await B.js(alLugar); await espera(200);
ok(await A.js(`return (await c.imp('modos/guerra-cuarto.js')).cu.empezo;`) === false, 'mismo cuarto: esperan al que falta');
await M.js(`Co.cerrar(); return 1;`);
ok(await hasta(A, `(await c.imp('modos/guerra-cuarto.js')).cu.empezo`, 1500) && await hasta(B, `(await c.imp('modos/guerra-cuarto.js')).cu.empezo`, 1500), 'mismo cuarto: el que faltaba se fue y la pelea empieza sola');

const errs = (await Promise.all([A, B, M].map((p) => p.js(`return c.errores.map(String);`)))).flat();
ok(!errs.length, 'sin errores en las tres páginas ' + (errs[0] || ''));
console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
for (const w of ws) await w.terminate();
process.exit(fallos ? 1 : 0);
