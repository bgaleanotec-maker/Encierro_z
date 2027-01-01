// La destrucción (www/js/destruccion/): huellas con cupo, cosas que se rompen, lo mismo en todos los celulares de una
// sala, nada por la red en un tiro fallado, y el juego como antes si no llega. También imprime cuánto cuesta por cuadro.
// Uso: node --expose-gc tests/destruccion/destruccion.mjs
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { instalar } from '../juego/dom.mjs';
const { loadImage } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const WWW = new URL('../../www/', import.meta.url).pathname, W = 412, H = 915;
instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
const R = new URL('../../www/js/', import.meta.url).href, traer = (f) => import(R + f);
await traer('main.js');
const { G, aim, Z, paso } = globalThis.__juego, { el } = await import('../juego/dom.mjs');
const Fx = await traer('fx.js'), Gun = await traer('gun.js'), Gr = await traer('granadas.js'), Wd = await traer('world.js'), Rend = await traer('rendimiento.js'), Esc = await traer('escenarios.js');
el('btnSolo').click(); for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 25));
await G.listaDestruccion;
const D = await traer('destruccion/index.js'), { capa } = D;

// ---------------------------------------------------------------- peso y arranque
const kb = ['efectos', 'cosas', 'fuego'].reduce((s, h) => s + statSync(`${WWW}modelos/destruccion/${h}.webp`).size, 0) / 1024;
ok(kb < 240, `las imágenes pesan ${kb.toFixed(0)} KB`);
ok(!readFileSync(WWW + 'index.html', 'utf8').includes('destruccion/'), 'no se pide al abrir la página: llega con la primera partida');
ok(Fx.Des.m === capa && Gun.capaTiro.m === D.Tiro, 'queda enganchada al empezar a jugar');
ok(capa.listo() === false && capa.fallo(W / 2, H * 0.8) === false && capa.tapa(W / 2, H / 2, { dano: 30 }) === false, 'mientras bajan las imágenes, el juego usa los efectos de siempre');
for (const h of ['efectos', 'cosas', 'fuego']) D.Arte.poner(h, await loadImage(`${WWW}modelos/destruccion/${h}.webp`));
ok(capa.listo(), 'con las imágenes, se activa');

// ---------------------------------------------------------------- vainas del revólver
{ const T = D.Tiro, F0 = 600, vistas = []; let pos = null, op = 1;
  const ctx = { set globalAlpha(v) { op = v; }, save() {}, restore() {}, rotate() {}, scale() {}, translate(x, y) { pos = [x, y]; }, drawImage() { vistas.push([...pos, op]); } };
  Wd.ponerCamara(0, -0.3, W, H, 70 * Math.PI / 180); T.reiniciar(); for (let i = 0; i < 6; i++) T.expulsar('m357', true, W / 2, H * 0.4, F0, i, 0.5, 0.86);
  for (let i = 0; i < 18; i++) { vistas.length = 0; T.delante(ctx, 1 / 60, F0); }
  let cerca = 1e9; for (let i = 0; i < vistas.length; i++) for (let j = i + 1; j < vistas.length; j++) cerca = Math.min(cerca, Math.hypot(vistas[i][0] - vistas[j][0], vistas[i][1] - vistas[j][1]));
  ok(vistas.length === 6 && vistas.every((v) => v[2] === 1), 'las seis vainas del revólver se ven, una sola vez cada una y opacas');
  ok(cerca > F0 * 0.02, `y caen separadas: la pareja más junta queda a ${cerca.toFixed(0)} px`); ok(vistas.every((v) => v[1] > H * 0.4), 'todas hacia abajo');
  for (let i = 0; i < 90; i++) { vistas.length = 0; T.delante(ctx, 1 / 60, F0); } ok(vistas.length === 0, 'y se van de la pantalla'); T.reiniciar(); }

// ---------------------------------------------------------------- humo del cañón
{ const T = D.Tiro, F0 = 600; let pos = null, op = 1, v = [];
  const ctx = { set globalAlpha(k) { op = k; }, save() {}, restore() {}, rotate() {}, scale() {}, translate(x, y) { pos = [x, y]; }, drawImage(...a) { v.push({ x: pos[0], y: pos[1], r: a[7] / 2, op }); } };
  Rend.ponerModo('alta'); Wd.ponerCamara(0, 0, W, H, 70 * Math.PI / 180); T.reiniciar();
  // lo que tapa en el centro: cada nube cuenta entera en su medio y nada en su orilla
  const centro = () => 1 - v.reduce((q, n) => q * (1 - n.op * Math.max(0, 1 - Math.hypot(n.x - W / 2, n.y - H / 2) / n.r)), 1);
  const tiro = () => T.disparo({ id: 'rifle', F: F0, x: W / 2, y: H / 2 + 20, dx: 0, dy: -1, flash: 1, a: 1, grande: false, sil: false });
  let nace = 0, peor = 0;
  for (let i = 0; i < 18; i++) { tiro(); for (let k = 0; k < 6; k++) { v = []; T.detras(ctx, 1 / 60, F0); nace = Math.max(nace, ...v.filter((n) => n.r < F0 * 0.2).map((n) => n.op)); } }
  for (let k = 0; k < 40; k++) { v = []; T.detras(ctx, 1 / 60, F0); if (k > 8) peor = Math.max(peor, centro()); }
  ok(nace > 0.15, `el humo se ve salir del cañón (${nace.toFixed(2)})`); ok(peor < 0.14, `tras una ráfaga de 18 tiros, a los 0,15 s tapa ${(peor * 100).toFixed(0)} % de lo que hay en la mira`);
  ok(v.some((n) => Math.abs(n.x - W / 2) > W * 0.3), 'y queda a los lados'); T.reiniciar(); }

// ---------------------------------------------------------------- en ráfaga, lo que salta no tapa a quién se le dispara
{ const Fx = await traer('fx.js'); Rend.ponerModo('alta'); Wd.ponerCamara(0, 0, W, H, 70 * Math.PI / 180);
  let pos = [0, 0], op = 1, v = []; const ctx = new Proxy({}, { get: (o, k) => k === 'translate' ? (x, y) => { pos = [x, y]; } : k === 'save' || k === 'restore' ? () => { pos = [0, 0]; } : k === 'drawImage' ? (im, x, y, w, h) => { v.push({ x: pos[0] + x + w / 2, y: pos[1] + y + h / 2, r: w / 2, op }); } : () => {}, set: (o, k, x) => { if (k === 'globalAlpha') op = x; return true; } });
  // cuánto se tapa, en promedio, de un círculo: cada nube cuenta entera en su medio y nada en su orilla
  const tapado = (x, y, R) => { let s = 0, n = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (i * i + j * j > 5) continue; n++; s += 1 - v.reduce((q, c) => q * (1 - c.op * Math.max(0, 1 - Math.hypot(c.x - x - i * R / 2.3, c.y - y - j * R / 2.3) / c.r)), 1); } return s / n; };
  const medir = (tiro, y, radio) => { Fx.limpiarFx(); capa.vaciar(); const d = 6.75, q = { x: 0, y: 0, d: 0, s: 0 }, L = []; Wd.proyectar(0, y, d, q, 0.3); let uno = 0, tras = 0;
    const cuadro = () => { Fx.actualizarFx(1 / 60); capa.actualizar(1 / 60); v = []; Fx.dibujarFx(ctx); L.length = 0; D.Hu.juntar(L); for (const f of L) if (f.prof < d + 0.2 && f.sr) f.pinta(ctx); return tapado(q.x, q.y, radio * q.s); };
    tiro(y, d); for (let k = 0; k < 6; k++) uno = Math.max(uno, cuadro()); for (let k = 0; k < 120; k++) cuadro();
    let n = 0, nubes = 0; for (let i = 0; i < 18; i++) { tiro(y, d); for (let k = 0; k < 6; k++) { const t = cuadro(); if (i > 5) { tras += t; n++; nubes += v.length; } } } return { uno, tras: tras / n, nubes: nubes / n }; };
  const prom = (f, y, r) => { const s = { uno: 0, tras: 0, nubes: 0 }; for (let i = 0; i < 12; i++) { const m = medir(f, y, r); for (const k in s) s[k] += m[k] / 12; } return s; }, pc = (x) => (x * 100).toFixed(0) + ' %';
  for (const [nombre, f, y, r, tope, ve] of [['balas que siguen de largo y pegan atrás', (y, d) => D.Hu.impacto({ x: 0.1 * Math.random(), y, z: d + 1.2, nx: 0, ny: 0, nz: -1, mat: 'concreto', l: false, d: d + 1.2 }, 1, null), 0, 0.13, 0.05, -1], ['sangre en la cabeza del zombi', (y, d) => Fx.sangre(0, y, d, 16, 0, 1, true), 0, 0.13, 0.25, 0.4], ['sangre en el pecho del zombi', (y, d) => Fx.sangre(0, y, d, 8, 0, 1, false), -0.45, 0.2, 0.25, 0.2], ['polvo en el pecho del rival', (y, d) => capa.chaleco(0, y, d, 0, 1, false), -0.5, 0.2, 0.25, 0.1], ['polvo en el casco del rival', (y, d) => capa.chaleco(0, y, d, 0, 1, true), 0, 0.13, 0.25, 0.1], ['polvo del rival sin las imágenes', (y, d) => Fx.polvoChaleco(0, y, d, 0, 1, false), -0.5, 0.2, 0.2, 0.05]]) {
    const m = prom(f, y, r); ok(m.tras < tope && m.uno > ve, `${nombre}: un tiro suelto tapa ${pc(m.uno)}; en plena ráfaga, ${pc(m.tras)} (${m.nubes.toFixed(1)} dibujos por cuadro)`); }
  Fx.limpiarFx(); capa.vaciar(); }

// ---------------------------------------------------------------- huellas
Rend.ponerModo('alta'); Wd.ponerCamara(0, -0.3, W, H, 70 * Math.PI / 180); Z.limpiar(); G.porGenerar = 0; capa.vaciar();
for (let i = 0; i < 200; i++) { capa.fallo(W * (0.1 + 0.8 * ((i * 37) % 100) / 100), H * (0.45 + 0.5 * ((i * 61) % 100) / 100), 1); capa.actualizar(1 / 60); }
const c = D.Hu.cuenta(); ok(c.huellas <= 48 && c.huellas > 10 && c.nubes <= 26 && c.pedazos <= 60, `200 tiros seguidos: ${c.huellas} huellas, ${c.nubes} nubes y ${c.pedazos} pedazos, dentro del cupo`);
for (let i = 0; i < 60 * 12; i++) capa.actualizar(1 / 60);
const c2 = D.Hu.cuenta(); ok(c2.huellas === c.huellas && c2.nubes === 0 && c2.pedazos === 0, 'a los 12 s el polvo y los pedazos se fueron; las huellas siguen');
capa.vaciar(); for (let i = 0; i < 6; i++) capa.fallo(W / 2, H * 0.85, 1); ok(D.Hu._huellas.length <= 3, 'varios tiros en el mismo sitio agrandan el daño en vez de encimar huellas');

// ---------------------------------------------------------------- cosas que se rompen
const pinta = () => { capa.intercalar(1 / 60); Z.dibujar(G.ctx); capa.despues(G.ctx); };
const apunta = (o) => [o.sx, o.sy - o.T.alto * o.s * 0.5];
capa.vaciar(); Wd.ponerCamara(0, 0, W, H, 70 * Math.PI / 180);
const caja = D.Ob.poner('caja', 0, 4); pinta();
ok(capa.tapa(...apunta(caja), { dano: 34 }) && !caja.roto, 'la caja recibe la bala');
for (let i = 0; i < 4; i++) capa.tapa(...apunta(caja), { dano: 34 }); ok(caja.roto, 'y con unos tiros se rompe'); ok(!capa.tapa(...apunta(caja), { dano: 34 }), 'rota, ya no tapa');
const muro = D.Ob.poner('muro', 0, 4); pinta(); const [mx, my] = apunta(muro);
let n = 0; while (capa.tapa(mx, my, { dano: 24 }) && n < 30) n++; ok(!muro.roto && n >= 2 && n < 6, `el muro se come a pedazos: tras ${n} tiro${n > 1 ? 's' : ''} en el mismo punto la bala pasa por el hueco`);
capa.vaciar(); const z = Z.generar('walker', 0, 0, 5, 5); Object.assign(z, { a: 0, d: 5, entra: 0, hp: 60 }); const barril = D.Ob.poner('barril', 0.5, 5), otro = D.Ob.poner('barril', 1.6, 5.2); Z.maquetar(); pinta();
barril.vida = 1; capa.tapa(...apunta(barril), { dano: 34 }); ok(barril.roto && z.muerto, 'el barril explota y tumba al zombi que tiene al lado');
for (let i = 0; i < 30; i++) capa.actualizar(1 / 60); ok(otro.roto, 'y prende al barril de al lado');
const vida = G.hp; ok(vida === G.max || vida > 0, 'el jugador sigue en pie');

// ---------------------------------------------------------------- los pedazos vuelan hacia afuera, ruedan y se quedan en el piso
{ const q = (x, y, z) => Math.hypot(x, z); capa.vaciar(); D.Ob.poner('caja', 1.2, 4); D.Ob.poner('barril', 0, 4); capa.intercalar(1 / 60); const b = D.Ob.lista[1]; b.mecha = 0.001; let alto = 0, paso1 = null;
  for (let i = 0; i < 150; i++) { capa.actualizar(1 / 60); const C = D.Hu._fis.cuerpos; for (const c of C) alto = Math.max(alto, c.y + Wd.OJO); if (i === 20) paso1 = C.filter((c) => c.datos.mat === 'madera').map((c) => c.x); }
  const C = D.Hu._fis.cuerpos.filter((c) => c.tipo === 'pedazo'), lejos = C.map((c) => q(c.x, 0, c.z - 4)).sort((x, y) => x - y), med = lejos[lejos.length >> 1];
  ok(alto < 2.6, `ningún pedazo de la explosión pasa de ${alto.toFixed(1)} m de alto (antes, 9)`);
  ok(med > 0.7 && med < 5, `y quedan regados alrededor: la mitad a menos de ${med.toFixed(1)} m del centro`);
  ok(paso1.length > 4 && paso1.filter((x) => x > 1.2).length > paso1.length * 0.6, 'la caja que rompe la onda sale despedida hacia el lado contrario del centro');
  ok(C.every((c) => c.dormido || Math.hypot(c.vx, c.vz) < 3), 'a los 2,5 s ya están quietos o casi'); capa.vaciar(); }

// ---------------------------------------------------------------- la explosión: tope, destellos y onda
{ capa.vaciar(); Z.limpiar(); const Fis = D.Hu._fis, cuantos = () => { const n = Fis.cuerpos.length; capa.explosion(0, -1.3, 5, 1); return Fis.cuerpos.length - n; }; const a = cuantos(), b = cuantos(), c = cuantos(); ok(a > 6 && b > 6 && c < a * 0.7, `dos explosiones completas a la vez; la tercera es más chica (${a}, ${b} y ${c} pedazos)`); capa.vaciar();
  const e = Z.generar('walker', 0, 0, 5, 5); Object.assign(e, { a: 0, d: 9, entra: 0 }); Z.maquetar(); const hp = e.hp; Gr.estallar(0, -1.3, 3.5, false); const ya = !!e.re; for (let i = 0; i < 20 && !e.re; i++) Gr.actualizar(1 / 60); ok(!ya && !!e.re && e.hp === hp && !e.aturdido && !e.kvx && !e.kvz, 'el zombi que está lejos acusa la onda cuando le llega, sin perder vida ni frenarse'); Z.limpiar(); capa.vaciar(); }

// ---------------------------------------------------------------- Guerra: igual en todos, y casi nada por la red
const foto = () => D.Ob.lista.map((o) => `${o.tipo}:${o.x.toFixed(4)}:${o.z.toFixed(4)}`).join('|');
const manda = []; capa.arena(4321, 0, (i) => manda.push(i)); const f1 = foto(); capa.arena(4321, 0, null); ok(f1 === foto() && D.Ob.lista.length === 8, 'con el mismo número de partida, las mismas 8 cosas en el mismo sitio');
capa.arena(4322, 0, null); ok(foto() !== f1, 'otra partida, otro reparto');
ok(D.Ob.lista.every((o) => D.Ob.lista.some((q) => q.tipo === o.tipo && Math.abs(q.x + o.x) < 1e-9 && Math.abs(q.z + o.z) < 1e-9)), 'el reparto es un espejo: ningún lado sale con ventaja');
ok(D.Ob.lista.every((o) => Math.hypot(o.x, o.z) < 7), 'nada queda encima de donde salen los jugadores (a 10 m del centro)');
capa.arena(4321, 0, (i) => manda.push(i)); capa.ponerMarco(0, -9, 0); Wd.ponerCamara(0, 0, W, H, 70 * Math.PI / 180); for (let i = 0; i < 40; i++) capa.fallo(W * i / 40, H * 0.7, 1); ok(manda.length === 0, '40 tiros fallados: ni un mensaje');
pinta(); const b1 = D.Ob.lista.find((o) => o.vis && o.tipo !== 'muro'); b1.vida = 1; capa.tapa(...apunta(b1), { dano: 30 }); ok(manda.length >= 1 && manda[0] === b1.i && b1.roto, 'romper algo: un mensaje con su número');
const m0 = manda.length, bb = D.Ob.lista.find((o) => !o.roto && o.tipo === 'caja'); capa.rompieron(bb.i); capa.rompieron(bb.i); capa.rompieron(99); ok(bb.roto && manda.length === m0, 'lo que rompió otro se rompe aquí una sola vez y no se reenvía');
{ capa.arena(4321, 0, (i) => manda.push(i)); const b = D.Ob.lista.find((o) => o.tipo === 'barril'), v = D.Ob.poner('barril', b.x + 0.8, b.z, true), k = manda.length; capa.rompieron(b.i); for (let i = 0; i < 40; i++) capa.actualizar(1 / 60); ok(v.roto && manda.length === k, 'si otro revienta un barril, el de al lado explota aquí sin que este celular reparta daño ni avise'); }
capa.arena(4321, 6, null); const rotas = capa.rotas(); capa.arena(4321, rotas, null); ok(rotas === 6 && capa.rotas() === rotas, 'quien vuelve a entrar encuentra roto lo que ya estaba roto');

// ---------------------------------------------------------------- seguridad: destellos
const Luz = await traer('armas/destello.js'); let t = 0; Luz.ponerReloj(() => t); let grandes = 0; for (let i = 0; i < 60; i++) { t += 90; if (Luz.destelloDisparo(1, false)) grandes++; } ok(grandes / 5.4 <= 3, `ráfaga de 5 s: ${(grandes / 5.4).toFixed(1)} destellos grandes por segundo (máximo 3)`);
Luz.ponerReloj(() => performance.now());

// ---------------------------------------------------------------- cuánto cuesta por cuadro (órdenes de dibujo y píxeles; los ms son de este computador)
const cta = { dib: 0, px: 0 }, g0 = { addColorStop() {} };
const contador = (cv) => { let e = [[1, 1]], s = 1; return new Proxy({}, { get: (o, k) => k === 'canvas' ? cv : k === 'save' ? () => { e.push([...e[e.length - 1]]); } : k === 'restore' ? () => { if (e.length > 1) e.pop(); } : k === 'scale' ? (x, y) => { const q = e[e.length - 1]; q[0] *= Math.abs(x); q[1] *= Math.abs(y); } : k === 'setTransform' ? (a) => { e[e.length - 1] = [a / 2, a / 2]; } : /^create/.test(String(k)) ? () => g0 : k === 'measureText' ? () => ({ width: 9 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'getTransform' ? () => ({ a: 2 }) : k === 'drawImage' ? (im, ...a) => { cta.dib++; const q = e[e.length - 1]; const w = a.length > 4 ? a[6] : a.length > 2 ? a[2] : im.width || 0, h = a.length > 4 ? a[7] : a.length > 2 ? a[3] : im.height || 0; if (cv === vista) cta.px += Math.min(W * H, Math.abs(w * q[0]) * Math.abs(h * q[1])); } : () => { }, set: () => true }); };
const vista = { width: W * 2, height: H * 2 }, crear = document.createElement; document.createElement = (n) => { if (n !== 'canvas') return crear(n); const cv = { width: 1, height: 1, style: {} }, x = contador(cv); cv.getContext = () => x; return cv; };
G.ctx = contador(vista); capa.soltarDibujos();
async function medir(con, modo) {
  Rend.ponerModo(modo); if (con) D.enganchar(); else D.soltar();
  G.modo = null; Z.limpiar(); G.hp = 100; G.estado = 'juego'; G.oleada = 6; G.porGenerar = 0; aim.dragYaw = 0; aim.dragPitch = -0.08; if (con) { capa.vaciar(); D.Ob.poner('barril', -1, 5); D.Ob.poner('muro', 0.4, 5); D.Ob.poner('caja', 1.2, 4.5); }
  const i = G.inv.findIndex((w) => w.def.id === 'rifle'); G.cur = i; G.cambioK = 1; const T = [], P = [], N = [];
  for (let k = 0; k < 60 * 12; k++) {
    G.hp = 100; G.inv[i].cargador = 25; G.inv[i].reserva = 90; G.recargaT = -1; G.gatillo = k % 240 < 180; aim.dragYaw = 0.12 * Math.sin(k / 40); if (k % 240 === 200) Gr.estallar(1.5, -1.4, 5, true); if (!Z.enemigos.length) { const e = Z.generar('walker', 0, 0.3, 6, 6); if (e) { e.atk = 99; e.d = 9; } }
    cta.dib = cta.px = 0; const t0 = performance.now(); paso(1 / 60); T.push(performance.now() - t0); P.push(cta.px / (W * H)); N.push(cta.dib); if (k % 60 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  const m = (a) => a.slice(120).reduce((x, y) => x + y, 0) / (a.length - 120), p95 = (a) => a.slice(120).sort((x, y) => x - y)[Math.floor((a.length - 120) * 0.95)];
  return { ms: m(T), p95: p95(T), px: m(P), px95: p95(P), n: m(N) };
}
await medir(true, 'alta'); // calentar
for (const [modo, nombre] of [['alta', 'calidad alta '], ['ahorro', 'calidad mínima']]) {
  const a = await medir(false, modo), b = await medir(true, modo);
  console.log(`  · ${nombre}: cálculo ${a.ms.toFixed(2)} → ${b.ms.toFixed(2)} ms por cuadro (95 %: ${a.p95.toFixed(2)} → ${b.p95.toFixed(2)}); copias de imagen ${a.n.toFixed(0)} → ${b.n.toFixed(0)}; pantallas pintadas ${a.px.toFixed(2)} → ${b.px.toFixed(2)} (95 %: ${a.px95.toFixed(2)} → ${b.px95.toFixed(2)})`);
  ok(b.ms - a.ms < 0.6, `${nombre.trim()}: disparando ráfagas y con explosiones suma menos de 0,6 ms de cálculo`);
  ok(b.px - a.px < (modo === 'alta' ? 2 : 0.9), `${nombre.trim()}: pinta en promedio menos de ${modo === 'alta' ? 'dos pantallas' : 'una pantalla'} más`);
}
process.exit(process.exitCode || 0);
