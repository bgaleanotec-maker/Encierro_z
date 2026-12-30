// Prueba del combate v2: vidas y reaparición, game over, heridas (sangrado, brazo, pierna), vendar y botiquín,
// zonas de impacto en zombis, granada (parábola, rebote, mecha, daño en área con caída), granada cocinada,
// gesto hacia arriba, bengala que atrae zombis, y guerra con vidas entre 3 páginas sobre ?net=local.
// Capturas: docs/capturas/v2-heridas.png, v2-granada-trayectoria.png, v2-granada.png, v2-guerra.png
// Uso: node tests/juego/v2-combate.mjs [solo|guerra]
import { Worker } from 'node:worker_threads';
import { writeFileSync, mkdirSync } from 'node:fs';
import { instalar, el, errores } from './dom.mjs';

const parte = process.argv[2] || '';
const OUT = process.env.OUT ? process.env.OUT.replace(/\/?$/, '/') : new URL('../../docs/capturas/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const W = 1080, H = 1920;

// ================================================================ 1. una página (solo)
async function solo() {
  const { view } = instalar({ W, H, url: 'http://localhost:8080/', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
  const raiz = new URL('../../www/js/', import.meta.url).href;
  await import(raiz + 'main.js');
  const J = globalThis.__juego;
  const { G, aim, Z, paso } = J;
  const Gm = await import(raiz + 'game.js');
  const Cb = await import(raiz + 'combate.js');
  const Gr = await import(raiz + 'granadas.js');
  const Wd = await import(raiz + 'world.js');
  const C = Cb.C;
  const pasos = (s) => { for (let i = 0, n = Math.round(s * 60); i < n; i++) paso(1 / 60); };
  const png = (n) => writeFileSync(OUT + n, view.toBuffer('image/png'));
  // sin oleadas que interrumpan: el escenario lo arma la prueba
  const congelar = () => { Z.limpiar(); G.porGenerar = 0; G.oleadaActiva = false; G.entreT = -1; };
  const zombi = (tipo, x, z) => { const e = Z.generar(tipo, 0, 0, 5, 5); e.a = Math.atan2(x, z); e.d = Math.hypot(x, z); e.entra = 0; return e; };
  const posZ = (e) => [Math.sin(e.a) * e.d, Math.cos(e.a) * e.d];

  el('btnSolo').click();
  for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 50));
  pasos(0.5);
  ok(G.estado === 'juego', 'empieza la partida solo');

  // ---------------------------------------------------------- vidas
  congelar();
  ok(C.vidas === 3 && C.vidasMax === 3, `3 vidas por partida (${C.vidas}/${C.vidasMax})`);
  ok((el('vidasIco').innerHTML.match(/<i/g) || []).length === 3, 'HUD: 3 corazones');
  Gm.danarJugador(500, { fuente: 'zombi', tipo: 'walker' });
  ok(G.caido && C.vidas === 2 && C.respawnT > 2.9 && G.estado === 'juego', `al morir pierde una vida y espera (vidas ${C.vidas}, vuelve en ${C.respawnT.toFixed(1)} s)`);
  ok(el('reaparicion').hidden === false && /Vuelves en 3/.test(el('reapSub').textContent), `aviso de reaparición: "${el('reapTitulo').textContent} · ${el('reapSub').textContent}"`);
  pasos(2);
  ok(G.caido, 'sigue caído a los 2 s');
  pasos(1.1);
  ok(!G.caido && G.hp === G.max && el('reaparicion').hidden, `reaparece a los 3 s con vida llena (${G.hp})`);
  ok(Cb.invulnerable() && !Gm.danarJugador(30, { fuente: 'zombi', tipo: 'walker' }) && G.hp === G.max, 'escudo breve: no recibe daño al volver');
  pasos(2.6);
  ok(Gm.danarJugador(10, { fuente: 'zombi', tipo: 'walker' }) && G.hp < G.max, `sin escudo a los 2,5 s (vida ${Math.round(G.hp)})`);
  ok((el('vidasIco').innerHTML.match(/class="vacia"/g) || []).length === 1, 'HUD: un corazón vacío');
  Gm.danarJugador(500, { fuente: 'zombi', tipo: 'walker' }); pasos(3.2);
  ok(C.vidas === 1 && !G.caido, 'segunda muerte: queda 1 vida');
  pasos(2.6);
  Gm.danarJugador(500, { fuente: 'zombi', tipo: 'walker' });
  ok(G.estado === 'fin' && C.vidas === 0, `sin vidas: se acaba la partida (estado ${G.estado})`);
  await new Promise((r) => setTimeout(r, 1000));
  ok(el('pFin').hidden === false, `pantalla final: "${el('finTitulo').textContent}"`);

  // ---------------------------------------------------------- heridas
  el('btnOtraVez').click(); pasos(0.2); congelar();
  ok(G.estado === 'juego' && C.vidas === 3 && Gr.inv.granadas === 2 && C.vendas === 2, `"Otra vez": 3 vidas, ${Gr.inv.granadas} granadas, ${C.vendas} vendas, ${C.botiquines} botiquín`);
  ok(Cb.tirarHerida('brute', 40, () => 0) === 'sangrado' && C.sangrado, 'un golpe fuerte puede abrir una herida que sangra');
  let hp0 = G.hp; pasos(2);
  const perdida = hp0 - G.hp;
  ok(perdida > 2.6 && perdida < 3.8, `sangrado: pierde vida sola (${perdida.toFixed(1)} en 2 s)`);
  ok(Cb.tirarHerida('pierna', 30, () => 0) === 'pierna' && C.pierna, 'tiro en la pierna: herida de pierna');
  ok(Math.abs(Gm.tiempoRecarga(G.inv[0]) - G.inv[0].def.recarga * 1.45) < 1e-9, `pierna herida: recarga más lenta (${G.inv[0].def.recarga} → ${Gm.tiempoRecarga(G.inv[0]).toFixed(2)} s)`);
  C.brazo = true;
  let minY = 0, maxX = 0;
  for (let i = 0; i < 150; i++) { paso(1 / 60); minY = Math.min(minY, C.swayY); maxX = Math.max(maxX, Math.abs(C.swayX)); }
  ok(minY < -6 && maxX > 2, `brazo herido: la mira se mece hacia arriba (y ${minY.toFixed(1)} px, x ±${maxX.toFixed(1)} px)`);
  pasos(0.2);
  ok(/<svg/.test(el('heridasIco').innerHTML) && (el('heridasIco').innerHTML.match(/class="p on"/g) || []).length === 2 && /gota/.test(el('heridasIco').innerHTML), 'HUD: silueta con brazo y pierna en rojo + gota de sangre');
  // vendar: soltar antes de tiempo cancela
  el('btnVendar').dispatch('pointerdown', { pointerId: 31 });
  ok(C.curando === 'venda', 'mantener "Vendar" empieza a vendar');
  pasos(1);
  el('btnVendar').dispatch('pointerup', { pointerId: 31 });
  ok(!C.curando && C.sangrado && C.vendas === 2, 'soltar antes de 2 s cancela (no gasta la venda)');
  // vendar completo, con captura a la mitad
  for (const [x, z] of [[-0.9, 3.2], [1.4, 5.5], [-2.2, 8], [0.6, 11]]) zombi('walker', x, z);
  aim.dragYaw = 0; aim.dragPitch = 0;
  G.inv[0].cargador = 12;
  el('btnVendar').dispatch('pointerdown', { pointerId: 32 });
  G.gatillo = true;
  for (let i = 0; i < 70; i++) { paso(1 / 60); for (const e of Z.enemigos) e.d = Math.max(e.d, 3); }
  ok(G.inv[0].cargador === 12, 'no dispara mientras se venda');
  await new Promise((r) => setTimeout(r, 40));
  paso(1 / 60);
  png('v2-heridas.png');
  G.gatillo = false;
  Z.limpiar();
  pasos(1);
  el('btnVendar').dispatch('pointerup', { pointerId: 32 });
  ok(!C.sangrado && !C.pierna && C.brazo && C.vendas === 1, `venda: quita el sangrado y una herida (queda brazo: ${C.brazo}, vendas ${C.vendas})`);
  // botiquín
  G.hp = 30;
  el('btnBotiquin').dispatch('pointerdown', { pointerId: 33 });
  pasos(3.1);
  el('btnBotiquin').dispatch('pointerup', { pointerId: 33 });
  ok(G.hp >= 89 && !C.brazo && C.botiquines === 0, `botiquín (3 s): +60 de vida y cura todo (vida ${Math.round(G.hp)}, botiquines ${C.botiquines})`);
  ok(Cb.empezarCura('botiquin') === 'sinBotiquin', 'sin botiquines no se puede');
  // entre oleadas se reponen
  G.oleada = 1; Gm.iniciarOleada(2); congelar();
  ok(C.vendas === C.vendasMax && C.botiquines === 1 && Gr.inv.granadas === 3 && Gr.inv.bengalas === 2, `nueva oleada: vendas ${C.vendas}, botiquín ${C.botiquines}, granadas ${Gr.inv.granadas}, bengalas ${Gr.inv.bengalas}`);

  // ---------------------------------------------------------- zonas de impacto en zombis
  congelar();
  aim.dragYaw = 0; aim.dragPitch = -0.05; pasos(0.1);
  const zA = zombi('walker', 0.6, 6), zB = zombi('walker', -0.6, 6);
  zA.fase = zB.fase = 1; zA.sw = zB.sw = 0;
  paso(1 / 60);
  let zonaA = '', zonaB = '';
  Z.disparo(zA.sx, zA.sy - (zA.sy - zA.by0) * 0.2, 1, 5, 0, { impacto(e, c, m, d, z) { zonaA = z; } });
  Z.disparo(zB.bx1 - 2, zB.sy - (zB.sy - zB.by0) * 0.85, 1, 5, 0, { impacto(e, c, m, d, z) { zonaB = z; } });
  ok(zonaA === 'pierna' && zA.pierna, `tiro bajo: zona "${zonaA}" (cojea)`);
  ok(zonaB === 'brazo' && zB.brazo, `tiro al costado del torso: zona "${zonaB}" (pega más suave)`);
  zB.brazo = false; zB.aturdido = zA.aturdido = 0; zB.golpe = zA.golpe = 0;
  const dA0 = zA.d, dB0 = zB.d;
  pasos(1);
  ok(dA0 - zA.d < (dB0 - zB.d) * 0.7, `el zombi herido en la pierna avanza más lento (${(dA0 - zA.d).toFixed(2)} m vs ${(dB0 - zB.d).toFixed(2)} m en 1 s)`);

  // ---------------------------------------------------------- granada
  congelar();
  G.hp = G.max; Gr.inv.granadas = 2;
  aim.dragYaw = 0; aim.dragPitch = -0.12; pasos(0.1);
  ok(Gr.preparar() && Gr.mano.activo, 'mantener "Granada": saca el pasador (la mecha corre)');
  pasos(0.4);
  for (const [x, z] of [[-1.2, 6.5], [0.8, 7.5], [2.5, 9.5], [-2.8, 10.5], [0.2, 13]]) zombi('walker', x, z);
  for (const e of Z.enemigos) e.pacifico = true;
  paso(1 / 60);
  await new Promise((r) => setTimeout(r, 40));
  paso(1 / 60);
  png('v2-granada-trayectoria.png');
  for (const e of Z.enemigos) e.pacifico = false;
  Z.limpiar();
  ok(Gr.soltar() && Gr.inv.granadas === 1, `soltar lanza (cocinada ${Gr.mano.t.toFixed(1)} s; quedan ${Gr.inv.granadas})`);
  const o = Gr.objetos.find((x) => x.vivo && x.tipo === 'granada');
  const y0 = o.y; let ymax = o.y, toca = false, tToca = 0, rebote = false, mechaIni = o.mecha;
  let antes = null, shakeMax = 0;
  let A = null, B = null, Cz = null, colocados = false;
  for (let i = 0; i < 240 && o.vivo; i++) {
    paso(1 / 60);
    ymax = Math.max(ymax, o.y);
    if (!toca && o.y <= -Wd.OJO + 0.05) { toca = true; tToca = o.t; }
    if (o.rebotes > 0) rebote = true;
    if (!o.vivo) shakeMax = G.shake;
    if (!colocados && o.t > mechaIni - 0.35) { // un poco antes de explotar, zombis alrededor de donde quedó
      colocados = true;
      const gx = o.x, gz = o.z;
      A = zombi('walker', gx + 0.3, gz + 0.2);
      B = zombi('brute', gx + 2.0, gz);
      Cz = zombi('walker', gx - 5.5, gz + 1);
      antes = { B: B.hp, C: Cz.hp, bajas: G.bajas, hp: G.hp };
      for (const e of [A, B, Cz]) e.aturdido = 2;
    }
  }
  const dist = Math.hypot(o.x, o.z);
  ok(ymax > y0 + 0.1 && toca, `parábola: sube ${(ymax - y0).toFixed(2)} m, cae al piso a los ${tToca.toFixed(2)} s`);
  ok(rebote, `rebota en el piso (${o.rebotes} rebotes) y queda a ${dist.toFixed(1)} m`);
  ok(!o.vivo && Math.abs(o.t - mechaIni) < 0.05, `explota cuando se acaba la mecha (${o.t.toFixed(2)} s tras lanzarla; mecha 2,2 s menos lo cocinado)`);
  for (let i = 0; i < 4; i++) paso(1 / 60);
  await new Promise((r) => setTimeout(r, 40)); // el lienzo de pruebas decodifica los sprites en segundo plano
  paso(1 / 60);
  png('v2-granada.png');
  const dB = antes.B - B.hp;
  ok(A.muerto, 'zombi en el centro: muere');
  ok(!B.muerto && dB > 40 && dB < 200 && B.pierna, `bruto a 2 m: daño parcial (${dB}) y queda cojo`);
  ok(Cz.hp === antes.C && !Cz.muerto, 'zombi a 5,5 m: fuera del radio (3 m), sin daño');
  ok(G.bajas === antes.bajas + 1 && G.hp === antes.hp, `cuenta la baja (+${G.bajas - antes.bajas}) y no te hiere a ${dist.toFixed(1)} m`);
  ok(shakeMax > 5, `sacude la pantalla (${shakeMax.toFixed(1)} px)`);
  // gesto rápido hacia arriba en el lado del disparo
  const toque = el('toque');
  toque.dispatch('pointerdown', { clientX: W * 0.8, clientY: H * 0.6, pointerId: 41 });
  toque.dispatch('pointermove', { clientX: W * 0.8, clientY: H * 0.48, pointerId: 41 });
  toque.dispatch('pointerup', { clientX: W * 0.8, clientY: H * 0.48, pointerId: 41 });
  ok(Gr.inv.granadas === 0 && Gr.activas() === 1, 'deslizar rápido hacia arriba lanza una granada');
  pasos(4.5); // explota y pasa el tiempo lento del remate (remate-zombi.js)
  ok(!Gr.preparar(), 'sin granadas no se puede sacar otra');
  // cocinada de más: explota en la mano
  Z.limpiar(); G.hp = G.max; Gr.inv.granadas = 1;
  Gr.preparar(); pasos(2.3);
  ok(!Gr.mano.activo && G.hp < 40, `cocinarla de más: explota en la mano (vida ${Math.round(G.hp)})`);
  pasos(3.5); G.hp = G.max; C.sangrado = C.brazo = C.pierna = false;

  // ---------------------------------------------------------- bengala
  congelar();
  aim.dragYaw = 0; aim.dragPitch = -0.1; pasos(0.1);
  ok(Gr.lanzarBengala() && Gr.inv.bengalas === 1, 'lanza una bengala');
  pasos(1.3);
  const bg = Gr.objetos.find((x) => x.vivo && x.tipo === 'bengala');
  const z1 = zombi('walker', bg.x + 6, bg.z + 3);
  const d0 = Math.hypot(posZ(z1)[0] - bg.x, posZ(z1)[1] - bg.z);
  pasos(3);
  const d1 = Math.hypot(posZ(z1)[0] - bg.x, posZ(z1)[1] - bg.z);
  ok(d1 < d0 - 1.5, `la bengala atrae a los zombis (de ${d0.toFixed(1)} a ${d1.toFixed(1)} m de ella)`);
  pasos(6);
  ok(!Gr.objetos.some((x) => x.vivo && x.tipo === 'bengala'), 'la bengala se apaga a los 8 s');

  ok(errores.length === 0, `sin errores (${errores.length}) ${errores.slice(0, 2).map(String).join(' | ')}`);
}

// ================================================================ 2. guerra con vidas (3 páginas)
function lanzar(url) {
  const w = new Worker(new URL('./v2-worker.mjs', import.meta.url), { workerData: { url, W: 720, H: 1280 }, resourceLimits: { maxOldGenerationSizeMb: 512 } });
  let n = 0; const pend = new Map();
  const listo = new Promise((r) => w.on('message', (m) => { if (m.listo) r(); else { const f = pend.get(m.id); pend.delete(m.id); if (f) f(m.r); } }));
  w.on('error', (e) => { console.error('WORKER', e); process.exitCode = 1; });
  const cmd = (c, extra) => new Promise((r) => { const id = ++n; pend.set(id, r); w.postMessage(Object.assign({ cmd: c, id }, extra)); });
  return { listo, cmd, w };
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
async function esperarQue(P, cond, ms) {
  const t0 = Date.now(); let st = null;
  while (Date.now() - t0 < ms) { st = await Promise.all(P.map((p) => p.cmd('estado'))); if (cond(st)) return st; await espera(150); }
  return st;
}

async function guerra() {
  const A = lanzar('http://localhost:8080/?net=local'); await A.listo;
  const a = await A.cmd('crear', { nombre: 'Brian', modo: 'todos', max: 3, vidas: 1 });
  ok(a.pantallaSala && a.sala.vidas === 1, `[guerra] sala "Todos contra todos" con 1 vida por jugador (código ${a.salaCodigo})`);
  const B = lanzar(`http://localhost:8080/?sala=${a.salaCodigo}&net=local`); await B.listo; await B.cmd('unirse', { nombre: 'Ana' });
  const Cc = lanzar(`http://localhost:8080/?sala=${a.salaCodigo}&net=local`); await Cc.listo; await Cc.cmd('unirse', { nombre: 'Caro' });
  const P = [A, B, Cc];
  let st = await esperarQue(P, (s) => s.every((x) => x.sala && x.sala.jugadores.length === 3) && s[2].sala.vidas === 1, 5000);
  ok(st[2].sala.vidas === 1, '[guerra] los invitados ven las vidas elegidas');
  await A.cmd('empezar');
  st = await esperarQue(P, (s) => s.every((x) => x.estado === 'juego' && x.modo === 'versus' && x.otros.every((o) => o.conPos)), 6000);
  ok(st.every((x) => x.estado === 'juego' && x.vidas === 1 && x.vidasMax === 1), `[guerra] los 3 empiezan con 1 vida: ${st.map((x) => x.banner).join(' | ')}`);
  const idAna = st[0].otros.find((o) => o.nombre === 'Ana').id, idCaro = st[0].otros.find((o) => o.nombre === 'Caro').id;

  // granada de Brian a 1,2 m de Caro: Caro recibe daño (decide quien la lanza); Ana la ve volar
  await espera(1800); // pasa el escudo de salida
  await A.cmd('granadaA', { objetivo: idCaro, dist: 1.2, mecha: 1.2, captura: OUT + 'v2-guerra.png' });
  st = await esperarQue(P, (s) => s[2].hp < 100, 4000);
  ok(st[2].hp < 100 && st[2].hp > 0, `[guerra] la granada hiere a Caro (vida ${st[2].hp}, heridas ${JSON.stringify(st[2].heridas)})`);
  ok(st[1].maxRemotas >= 1 && st[2].maxRemotas >= 1, `[guerra] Ana y Caro ven la granada de Brian (${st[1].maxRemotas}, ${st[2].maxRemotas})`);
  await Cc.cmd('curar'); // que el sangrado no la elimine antes de tiempo en la prueba

  // Brian elimina a Ana: con 1 vida queda fuera y observa
  await A.cmd('blanco', { objetivo: idAna });
  st = await esperarQue(P, (s) => s[1].yo.muertes >= 1, 15000);
  await A.cmd('blanco', { objetivo: null });
  ok(st[1].yo.eliminado && st[1].vidas === 0 && st[1].estado === 'juego', `[guerra] Ana pierde su única vida: eliminada ("${st[1].reapTitulo}")`);
  await espera(4000);
  st = await Promise.all(P.map((p) => p.cmd('estado')));
  ok(!st[1].yo.vivo && st[1].caido && st[1].estado === 'juego', '[guerra] Ana no reaparece: observa la partida');
  ok(st[0].otros.find((o) => o.id === idAna).eliminado && st[2].otros.find((o) => o.id === idAna).eliminado, '[guerra] los demás la ven eliminada');
  ok(st[2].feed.some((f) => /Brian/.test(f) && /Ana/.test(f)), `[guerra] registro de bajas en Caro: ${JSON.stringify(st[2].feed)}`);
  ok(st[0].estado === 'juego', '[guerra] quedan 2 en pie: la partida sigue');

  // Brian elimina a Caro: último en pie
  await A.cmd('blanco', { objetivo: idCaro });
  st = await esperarQue(P, (s) => s.every((x) => x.estado === 'fin'), 15000);
  await A.cmd('blanco', { objetivo: null });
  ok(st.every((x) => x.estado === 'fin' && x.vs.razon === 'ultimo'), `[guerra] último en pie: termina para todos (${st.map((x) => x.vs.razon).join(', ')})`);
  await espera(1100);
  st = await Promise.all(P.map((p) => p.cmd('estado')));
  ok(st[0].finTitulo === '¡Ganaste!' && st[1].finTitulo === 'Ganó Brian', `[guerra] "${st[0].finTitulo}" / "${st[1].finTitulo}" · ${st[1].vs.tabla.map((r) => `${r.nombre} ${r.frags}/${r.muertes} vidas ${r.vidas}`).join(', ')}`);
  ok(st[0].vs.tabla[0].nombre === 'Brian' && st[0].vs.tabla[0].vidas === 1, '[guerra] marcador final: Brian primero, con su vida');
  const errs = st.flatMap((x) => x.errores || []);
  ok(errs.length === 0, `[guerra] sin errores en las páginas ${errs.slice(0, 2).join(' | ')}`);
  for (const p of P) await p.w.terminate();
}

if (!parte || parte === 'solo') await solo();
if (!parte || parte === 'guerra') await guerra();
console.log(process.exitCode ? '\nFALLÓ' : '\nTODO BIEN');
process.exit(process.exitCode || 0);
