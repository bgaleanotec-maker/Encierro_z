// Zombis y combatientes en 3D sobre el lienzo del juego.
//
// enemies.js y avatares.js siguen mandando: dónde está cada uno, qué hace y qué zona se le puede dar. Aquí se pone la
// postura (poses.js) y se pintan todos los del cuadro de una vez, cada uno en su recuadro, en el mismo WebGL de las
// armas (visor.js). Ellos copian cada recuadro en su orden de siempre, de lejos a cerca, con su sombra y su nombre.
// Si algo falla o no cabe, esa figura sale con el dibujo de siempre. Cuándo se prende lo decide encender.js.
import { cam, OJO } from '../world.js';
import * as Lugar from '../mundo3d/vista.js';
import { capaZombi, intercalar, aspecto } from '../enemies.js';
import { capaAvatar } from '../avatares.js';
import * as FJ from '../fisica-juego.js';
import * as Visor from './visor.js';
import * as Poses from './poses.js';
import * as Coreo from './coreografia.js';

export const MODELOS = { zombi: 'modelos/zombi/zombi.glb', soldado: 'modelos/soldado/soldado.glb' };
export const TOPE = 8, TOPE_LIGERA = 5;   // figuras 3D a la vez; las más lejanas salen con el dibujo de siempre
const LADO_ESCENA = 1536;                 // en un remate hay un solo soldado y llena la pantalla
const LADO0 = 1024;                       // lienzo compartido, en píxeles
const LEJOS = [230, 95];                  // px de alto: por debajo, menos triángulos
// Bruto: la misma malla, engordada por zonas al cargar (metros). Con dos números, del comienzo al final del hueso: el brazo
// es grueso en el hombro y se afina hacia la muñeca; antes era un globo parejo. El peso va en la barriga, que cuelga (BARRIGA).
const GORDO = { pecho: [0.072, 0.050], vientre: [0.096, 0.072], pelvis: [0.064, 0.086], brazoD: [0.044, 0.018], brazoI: [0.044, 0.018], antebrazoD: [0.020, 0.005], antebrazoI: [0.020, 0.005], manoD: 0.013, manoI: 0.013, musloD: [0.052, 0.026], musloI: [0.052, 0.026], piernaD: [0.026, 0.010], piernaI: [0.026, 0.010], cuello: 0.044, cabeza: 0.004, quijada: 0.014 }, BARRIGA = 0.115;

let I = null, T = null, Mat = null, tope = TOPE;
const tipos = {};                          // zombi / soldado: { base, mallas, libres, uso }
export const medidas = { figuras: 0, dibujos: 0, triangulos: 0, ms: 0, nitMin: 0, nitMax: 0 }; // nit: píxeles por px de pantalla de la figura peor y de la mejor

/** Carga un tipo ('zombi' o 'soldado'). Las armas 3D tienen que estar listas: se usa su mismo WebGL. */
export async function pedir(tipo) {
  if (tipos[tipo]) return true;
  I = Visor.interno(); if (!I) return false;
  T = I.T; Mat = I.Mat; Poses.iniciar(T);
  const mio = I;
  try {
    const url = MODELOS[tipo], g = await (I.op.leer ? I.op.leer(url).then((b) => I.lector.parseAsync(b, '')) : I.lector.loadAsync(url));
    if (Visor.interno() !== mio) return false;
    const t = { base: g.scene, parser: g.parser, mallas: {}, pinturas: new Map(), libres: [], uso: new Map(), texturas: new Set() };
    g.scene.traverse((o) => { if (o.isSkinnedMesh) { t.mallas[o.userData.malla] = { o, geo: versiones(o), gordo: null }; for (const k of ['map', 'normalMap', 'roughnessMap']) if (o.material[k]) t.texturas.add(o.material[k]); } });
    if (tipo === 'zombi') {
      for (const n of ['cuerpo', 'cabezaD']) t.mallas[n].gordo = versiones(t.mallas[n].o, engordar(t.mallas[n].o));
      const j = g.parser.json.materials;
      for (let i = 0; i < j.length; i++) if (/^(pintura|cabeza[B-D])-/.test(j[i].name)) { const m = await g.parser.getDependency('material', i); t.pinturas.set(j[i].name, m.map); t.texturas.add(m.map); }
    }
    await Visor.achicar(t.texturas); if (Visor.interno() !== mio) return false;
    t.libres.push(copia(t));
    if (!I.op.contexto) {
      for (const x of t.texturas) { await new Promise((s) => requestAnimationFrame(s)); if (Visor.interno() !== mio) return false; I.r.initTexture(x); }
      const c = t.libres[0]; I.escena.add(c.raiz); const listo = I.r.compileAsync(I.escena, I.cam3); I.escena.remove(c.raiz); await listo;
      if (Visor.interno() !== mio) return false;
    }
    tope = I.ligera ? TOPE_LIGERA : TOPE;
    tipos[tipo] = t;
    if (tipo === 'soldado' && !I.op.contexto) setTimeout(() => { try { if (Visor.interno() === mio && tipos.soldado === t) for (const n in t.mallas) trozos(t, n); } catch (e) { /* se hará al usarlo */ } }, 1500);
    return true;
  } catch (e) { if (I && I.op.contexto) throw e; return false; }
}
export function lista(tipo) { return !!tipos[tipo]; }
export function prender() {
  Visor.reservar(LADO0);
  Object.assign(capaZombi, { cuadro: (l, k) => cuadro('zombi', l, k), pintar: (c, e) => pintar('zombi', c, e), apoyo: (e) => apoyo('zombi', e), recorte, toca, prepara: (e) => setTimeout(() => { const t = tipos.zombi, u = t && I && t.uso.get(e); if (u) for (const n in u.m) if (u.m[n].visible) trozos(t, n); }, 90) });
  Object.assign(capaAvatar, { cuadro: (l, k) => cuadro('soldado', l, k), pintar: (c, e) => pintar('soldado', c, e), apoyo: (e) => apoyo('soldado', e), boca, punto: (e, hueso, x, y, z) => punto(e.T ? 'zombi' : 'soldado', e, hueso, x, y, z), escena });
}
export function apagar() { capaZombi.cuadro = capaZombi.pintar = capaZombi.recorte = capaZombi.toca = capaZombi.apoyo = capaAvatar.apoyo = capaAvatar.cuadro = capaAvatar.pintar = capaAvatar.punto = capaAvatar.escena = null; Visor.reservar(0); }
/** Menos figuras a la vez cuando el celular va justo (0 = todas las de siempre). */
export function limitar(n) { tope = n; }
export function maximo() { return I && I.ligera ? TOPE_LIGERA : TOPE; }
export function soltar() {
  apagar();
  for (const k in tipos) {
    const t = tipos[k];
    try { for (const x of t.texturas) x.dispose(); for (const n in t.mallas) for (const g of [...t.mallas[n].geo, ...(t.mallas[n].gordo || []), ...(t.mallas[n].rota ? [t.mallas[n].rota] : [])]) g.dispose(); } catch (e) { /* ya no estaba */ }
    delete tipos[k];
  }
  I = null; if (aparte) aparte.width = aparte.height = 1; aparte = null;
}

// Guerra con zombis: primero se pintan los rivales, luego los zombis en el mismo lienzo, y después se copian todos
// intercalados por distancia. Los rivales se guardan aparte antes de que los zombis borren el lienzo; si no, cada rival
// salía con el recorte de un zombi.
let aparte = null;
const imagen = () => (I.op.imagen ? I.op.imagen() : I.lienzo);
function guardarAparte(t) {
  let h = 0; for (const u of t.uso.values()) if (u.sirve) h = Math.max(h, u.r.y + u.r.ch);
  if (!h) return;
  if (!aparte) { aparte = document.createElement('canvas'); aparte.width = aparte.height = LADO0; }
  const c = aparte.getContext('2d'); c.clearRect(0, 0, LADO0, LADO0); c.drawImage(imagen(), 0, 0, LADO0, h, 0, 0, LADO0, h);
  t.de = aparte;
}

// Una geometría por nivel de detalle: comparten los mismos puntos y solo cambia el tramo de índices.
function versiones(o, pos) {
  const l = o.userData.lod || [[0, o.geometry.index.count]];
  return l.map(([ini, n]) => { const g = new T.BufferGeometry(); for (const k in o.geometry.attributes) g.setAttribute(k, o.geometry.attributes[k]); if (pos) { g.setAttribute('position', pos); g.gordo = true; } g.setIndex(o.geometry.index); g.setDrawRange(ini, n); return g; });
}
// Cada punto se aleja del eje de sus huesos (y un poco por su normal): así la ropa y lo que hay debajo crecen parejo.
const TRAMOS = { pelvis: 'vientre', vientre: 'pecho', pecho: 'cuello', cuello: 'cabeza', brazoD: 'antebrazoD', antebrazoD: 'manoD', brazoI: 'antebrazoI', antebrazoI: 'manoI', musloD: 'piernaD', piernaD: 'pieD', musloI: 'piernaI', piernaI: 'pieI' };
function engordar(o) {
  const a = o.geometry.attributes, n = a.position.count, hu = o.skeleton.bones, inv = o.skeleton.boneInverses, m = new T.Matrix4(), sitio = {}, r = new Float32Array(n * 3);
  const esc = new T.Vector3().setFromMatrixScale(inv[0]).x; // la malla viene cuantizada: se trabaja en sus unidades
  hu.forEach((b, i) => { sitio[b.name] = new T.Vector3().setFromMatrixPosition(m.copy(inv[i]).invert()); });
  const nor = new Map(), clave = (i) => a.position.getX(i).toFixed(5) + ',' + a.position.getY(i).toFixed(5) + ',' + a.position.getZ(i).toFixed(5), p = new T.Vector3(), q = new T.Vector3(), d = new T.Vector3();
  for (let i = 0; i < n; i++) { const k = clave(i), v = nor.get(k) || [0, 0, 0]; v[0] += a.normal.getX(i); v[1] += a.normal.getY(i); v[2] += a.normal.getZ(i); nor.set(k, v); }
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(a.position, i); d.set(0, 0, 0); let c = 0, pa = 0;
    for (let j = 0; j < 4; j++) {
      const w = a.skinWeight.getComponent(i, j), b = hu[a.skinIndex.getComponent(i, j)].name; if (!w) continue;
      const s = sitio[b], f = sitio[TRAMOS[b]], G = GORDO[b] || 0; let en = 0; q.copy(p).sub(s);
      if (f) { const e = f.clone().sub(s), l = e.lengthSq(); en = Math.max(0, Math.min(1, q.dot(e) / l)); q.addScaledVector(e, -en); }
      c += w * (G.length ? G[0] + (G[1] - G[0]) * en : G); if (b === 'vientre') pa += w; else if (b === 'pelvis') pa += w * 0.55; else if (b === 'pecho') pa += w * 0.45 * (1 - en);
      d.addScaledVector(q.normalize(), w);
    }
    const v = nor.get(clave(i)), l = Math.hypot(v[0], v[1], v[2]) || 1; d.normalize().multiplyScalar(0.8); d.x += v[0] / l * 0.2; d.y = d.y * 0.4 + v[1] / l * 0.1; d.z += v[2] / l * 0.2;
    const fr = Math.max(0, -d.z) ** 1.5 * pa * BARRIGA;
    r[i * 3] = p.x + d.x * c / esc; r[i * 3 + 1] = p.y + (d.y * c - fr * 0.4) / esc; r[i * 3 + 2] = p.z + (d.z * c - fr) / esc;
  }
  return new T.BufferAttribute(r, 3);
}
// Lo que el lugar sin cámara les hace a las figuras (mundo3d/vista.js): qué las tapa, la bruma y la luz de donde están parados.
const COMUN = { luz: null }, FL = { n: [0, 0, 0], a: 0, l: [1, 1, 1] };
function comunDe(luz) {
  if (COMUN.luz !== luz) { const t = plano(new Uint8Array(16).fill(255), 2, 2); Object.assign(COMUN, { luz, borde: luz.borde, sol: luz.sol, giro: { value: new T.Matrix3() }, lejos: { value: t }, tapa: { value: 0 }, de: null, vacia: t }); }
  return COMUN;
}
const plano = (d, w, h) => { const t = new T.DataTexture(d, w, h, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t; };
function lugarCuadro() { CORRE = Lugar.corre();
  if (!COMUN.luz) return; const z = Lugar.distancias(); COMUN.tapa.value = z ? (capaAvatar.seVen ? 2 : 1) : 0; if (!z || COMUN.de === z) return;
  if (COMUN.lejos.value !== COMUN.vacia) COMUN.lejos.value.dispose();
  COMUN.lejos.value = plano(z.d, z.w, z.h); COMUN.de = z;
}
function lugarFigura(u, x, z, rival) {
  const si = Lugar.figura(x, z, FL); for (const n in u.m) { const c = u.m[n].cap; if (!c || !c.uNiebla) continue; if (si) { c.uNiebla.value.set(FL.n[0], FL.n[1], FL.n[2], FL.a); c.uLuzF.value.set(FL.l[0], FL.l[1], FL.l[2]); } else { c.uNiebla.value.w = 0; c.uLuzF.value.set(1, 1, 1); } }
  // el rival no se puede perder en lo oscuro: un filo de luz fría en el contorno, más fuerte cuanto más negro es lo que tiene detrás
  const det = si ? 0.3 * FL.n[0] + 0.5 * FL.n[1] + 0.2 * FL.n[2] : 0.55 - 2 * I.luz.falta(), k = Math.max(0, Math.min(1, (0.62 - det) / 0.45)), d = Math.hypot(x, z);
  const h = FILO * k * (rival ? 0.12 + 0.88 * Math.min(1, d / 12) : 0.75 * Math.max(0, Math.min(1, (d - 2) / 7))); // al zombi, solo de lejos: de cerca manda la luz del sitio
  for (const n in u.m) if (u.m[n].cap && u.m[n].cap.uFilo) u.m[n].cap.uFilo.value.set(0.50 * h, 0.68 * h, 0.86 * h, rival ? 0.014 + 0.014 * k : 0.008 * k);
}
const FILO = 0.40;
// Por el cuello, el ruedo de la camisa, los rotos y el pelo se ve la tela o el cuero por dentro: se pinta, pero casi a oscuras.
// Negativo: esa malla trae pelo, y de la frente para arriba no se pinta por dentro (quedaba tan tupido que tapaba la cara).
const DENTRO = { cabeza: -0.34, cabezaB: -0.20, cabezaC: -0.34, equipo: 0.05 };
/** Una figura: huesos propios; malla y texturas, las mismas de todas. */
function copia(t) {
  const raiz = t.base.clone(true), por = {}, m = {}; raiz.matrixAutoUpdate = false;
  raiz.traverse((n) => { if (n.name) por[n.name] = n; });
  let hu = null, sk = null;
  raiz.traverse((n) => {
    if (!n.isSkinnedMesh) return;
    const o = t.mallas[n.userData.malla].o; hu = hu || o.skeleton.bones.map((b) => por[b.name]); sk = sk || new T.Skeleton(hu, o.skeleton.boneInverses);
    n.material = o.material.clone(); n.cap = Mat.vestir(T, n.material, { trama: 40, fuerza: 0.50, tono: 0.16, capsulas: !I.ligera, lugar: true, heridas: !I.ligera, remate: true }, comunDe(I.luz)); n.material.side = T.DoubleSide; n.cap.uDentro.value = DENTRO[n.userData.malla] || 0.30; n.bind(sk, o.bindMatrix); n.frustumCulled = false; m[n.userData.malla] = n;
  });
  const z = Poses.esqueleto(hu), i0 = sk.boneInverses[0].elements, s0 = sitioQuieto(z, hu[0].name); t.mide = [s0.x + i0[12], s0.y + i0[13], s0.z + i0[14], i0[0]]; for (const n in m) if (m[n].cap.uMide) m[n].cap.uMide.value.set(...t.mide);
  Coreo.listoParaAcusar(T, z); return { raiz, m, z, sirve: false, est: null, mm: new T.Matrix4(), A: new Float32Array(APOYO.length * 4), nit: 0 };
}

// ---------------------------------------------------------------- cada tipo
const numero = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
let MH = null, QF = null, Q0 = null, Q1, V0 = null, S0, P0, MV, MM, M3, V1, SO = null;
// hacia dónde cae la sombra, en el mundo: metros por metro de alto. No gira con el celular.
let CORRE = [0.22, -0.16]; // cada lugar dice la suya (Lugar.corre)
function vestirZombi(t, u, e, lod) {
  const id = e.T.id, [cab, pin] = aspecto(id, e.seed, e.bata);
  const R = e.muerto && e.rem && capaZombi.piel ? e.rem : null; if (R) capaZombi.piel(e);
  tonos(u, e); const gordo = id === 'brute'; for (const n in u.m) u.m[n].cap.uLiso.value = gordo && n === 'cuerpo' ? 5 : 0; const f = e.flash > 0 ? 0.006 : 0;
  for (const n in u.m) {
    const o = u.m[n], q = t.mallas[n]; o.visible = n === 'cuerpo' || n === cab; if (!o.visible) continue;
    const mapa = (pin && t.pinturas.get((n.length > 6 && n !== 'cuerpo' ? n + '-' : 'pintura-') + pin)) || q.o.material.map;
    if (o.material.map !== mapa) o.material.map = mapa;
    if (o.cap && o.cap.uHer) for (let i = 0; i < 4; i++) { const h = e.her && e.her[i], v = o.cap.uHer.value[i]; if (h) v.set(h[0] * (gordo && !h[4] ? 1.25 : 1), h[1], h[2] * (gordo ? 1.5 : 1), h[3]); else v.w = 0; }
    o.geometry = (gordo && q.gordo ? q.gordo : q.geo)[Math.min(lod, q.geo.length - 1)]; o.material.emissive.setRGB(f, f * 0.5, f * 0.4);
    if (R && R.roto && !gordo) o.geometry = trozos(t, n); vestirRemate(o, R);
  }
}
/** Cada uno con su tono: ropa más o menos lavada, tirando a tierra o a gris, piel más o menos pálida, y su propia mugre. */
function tonos(u, e) {
  if (u.tonoDe === e.seed) return; u.tonoDe = e.seed; const a = numero(e.seed + 21), b = numero(e.seed + 22), d = numero(e.seed + 23), l = 0.92 + 0.56 * a, p = 0.88 + 0.20 * b, v = numero(e.seed + 26); // v: piel de verdosa a amoratada
  for (const n in u.m) { const m = u.m[n], q = m.cap; m.material.color.setRGB(p * (1.02 - 0.05 * d), p, p * (0.95 + 0.07 * d)); q.uPielZ.value.set(1.18 + 0.14 * v, 1.32 - 0.12 * v, 1.06 + 0.15 * v, 1); q.uTono.value.set(l * (1.13 - 0.25 * d), l, l * (0.84 + 0.30 * d)); q.uMugre.value.x = numero(e.seed + 24) * 40; } u.sucio = 0.55 + 0.45 * numero(e.seed + 25);
}
const CUERPO = { walker: 1.78, runner: 1.70, brute: 1.83 }; // alto del modelo que corresponde al alto del juego
// Al caer, el cuerpo sale de la postura que tenía en ese momento y sigue una de las caídas de coreografia.js.
// En estos remates el cuerpo va por el aire: se va en diagonal. Derecho hacia atrás se veía de pies, sin torso ni cabeza, como una araña.
const VUELA = { volantin: 0.95, portazo: 0.5, cielo: 0.95 }; // radianes
const OP = { esp: false, hacia: 0, cae: null, sem: undefined };
function posarZombi(u, e) {
  if (!e.muerto || e.rag) { u.cae = null; Poses.posarZombi(u.z, e); if (e.re && !e.muerto) Coreo.acusarZombi(T, u.z, e.re, e); return; }
  if (!u.cae || u.cae.e !== e || e.tm < u.cae.tm) { // un cuadro vivo antes de caer: de ahí sale
    e.muerto = false; Poses.posarZombi(u.z, e); e.muerto = true; const c = e.como || {}, hac = c.ux === undefined ? 0 : Math.atan2(c.ux, c.uz) - Math.atan2(e.wx, e.wz);
    let hacia = -Math.atan2(Math.sin(hac), Math.cos(hac)); const n = Coreo.cualCaida({ hacia, zona: c.zona || (e.muerteCab ? 'cabeza' : 'torso'), fuerza: c.fuerza, tipo: e.T.id, semilla: numero(e.seed + 11) });
    u.cae = { e, tm: 0, de: Coreo.copiar(u.z), C: e.rem || Coreo.variante(n, e.seed), sem: e.rem ? undefined : e.seed, peso: e.rem ? null : {}, esp: numero(e.seed + 17) < 0.5, hacia: e.rem ? (VUELA[e.rem.tipo && e.rem.tipo.id] ? (numero(e.seed + 19) < 0.5 ? -1 : 1) * VUELA[e.rem.tipo.id] * (0.9 + 0.2 * numero(e.seed + 18)) : Math.abs(hacia) < 1.6 ? hacia : 0) : Coreo.rumbo(n, hacia) };
  }
  u.cae.tm = e.tm; OP.esp = u.cae.esp; OP.hacia = u.cae.hacia; OP.cae = u.cae.peso; OP.sem = u.cae.sem; u.S = Coreo.posar(T, u.z, u.cae.C.K, e.tm, u.cae.de, OP);
}
function ubicarCaida(u, k) { const S = u.S; V0.set(S.x, S.y, S.z).multiplyScalar(k).applyQuaternion(Q0); P0.add(V0); Q0.multiply(S.q); }
function ubicarZombi(u, e) {
  const k = e.T.alto * (e.est || 1) / CUERPO[e.T.id], fl = (e.T.id === 'runner' ? 0.90 : 1) * (0.96 + 0.08 * numero(e.seed + 51));
  S0.set(k * fl, k, k * fl); P0.set(e.wx, -OJO, -e.wz);
  Q0.setFromAxisAngle(V0.set(0, 1, 0), Math.atan2(e.wx, -e.wz) + (e.gira || 0) * (e.muerto ? 1 - Poses.suave(e.tm / 0.5) : 1));
  if (u.cae) { // el polvo cae donde cae él
    if (e.rem) (u.fr = u.fr || new T.Matrix4()).compose(P0, Q1.copy(Q0).multiply(QF.setFromAxisAngle(V0, u.cae.hacia)), S0); ubicarCaida(u, k); return; }
  if (e.muerto) {
    let dx = Math.sin(e.a) * 0.9 + Math.cos(e.a) * 0.4 * e.lado, dz = Math.cos(e.a) * 0.9 - Math.sin(e.a) * 0.4 * e.lado, ang = Poses.suave(e.tm / 0.75) * 1.5;
    if (e.rag) { const c = FJ.leerCaida(e.rag); dx = c.dx; dz = c.dz; ang = c.ang; }
    const n = Math.hypot(dx, dz) || 1, a = Math.min(1.5, ang);
    Q0.premultiply(Q1.setFromAxisAngle(V0.set(-dz / n, 0, -dx / n), a)); P0.y += (e.T.id === 'brute' ? 0.16 : 0.10) * Math.sin(a);
  }
}
const TINTE = 0.62;
function vestirSoldado(t, u, f, lod) {
  const o = f.o3, R = o.rem, roto = !!R && R.roto > 0;
  for (const n in u.m) { const m = u.m[n]; m.geometry = roto ? trozos(t, n) : t.mallas[n].geo[Math.min(lod, t.mallas[n].geo.length - 1)]; vestirRemate(m, R); }
  u.m.cuerpo.material.color.setScalar(0.65 + 1.8 * I.luz.falta());
  const E = u.m.equipo, lej = Math.max(0, Math.min(1, (Math.hypot(f.wx, f.wz) - 3) / 9)), q = E.cap;
  if (u.color !== o.color) { // dos tonos del mismo color: la cinta de tela, gastada, para cerca; y el puro, el que se lee de lejos. Antes iba siempre el puro y con luz propia: parecía pintado encima
    const c = E.material.color.set(o.color), M = Math.max(c.r, c.g, c.b), p = [c.r, c.g, c.b]; u.color = o.color; u.claro = c.b > c.r && c.b > c.g ? 1.6 : 1; // el azul se ve más oscuro que el rojo con la misma luz
    u.puro = p.map((v) => TINTE * v * (0.35 + 0.65 * v / M)); u.tela = p.map((v) => (0.19 * v + 0.012) * (v === M ? 1 : 0.8) * u.claro ** 0.5); q.uDet.value.set(26, 0.95, 0.42); E.material.roughness = 1.4; // trama más gruesa que la del uniforme, y mate: así materiales.js la trata como tela (borde, mugre y desgaste)
  }
  const k = lej * lej * (3 - 2 * lej); E.material.color.setRGB(u.tela[0] + (u.puro[0] - u.tela[0]) * k, u.tela[1] + (u.puro[1] - u.tela[1]) * k, u.tela[2] + (u.puro[2] - u.tela[2]) * k);  if (o.muerto) E.material.color.multiplyScalar(0.55); /* caído se le ve por dentro: sin esto, un bloque rojo */ q.uMugre.value.set(5.3, 0.95 * (1 - k));
  E.material.emissive.setRGB(u.puro[0], u.puro[1], u.puro[2]).multiplyScalar(((0.35 + 0.55 * k) * I.luz.falta() + 0.36 * k) * u.claro * (o.muerto ? 0.35 : 1)); // de cerca manda la sombra de los pliegues; de lejos, algo de luz propia para que se sepa de qué equipo es
}
function posarSoldado(u, f) {
  if (f.o3.rem) { posarRemate(u, f); return; }
  if (f.o3.muerto) { // cae con la caída que toca; al reaparecer se olvida
    const o = f.o3; if (!u.cae || u.cae.e !== f || o.tm < u.cae.tm) {
      const s = numero((o.semilla || 0) + String(o.nombre || '').length * 0.37), hacia = o.empuja || 0, n = Coreo.cualCaida({ hacia, zona: o.zona || 'torso', fuerza: o.fuerza, tipo: '', semilla: s }); u.cae = { e: f, tm: 0, de: Coreo.copiar(u.z), arma: { p: u.z.h.arma.position.clone(), q: u.z.h.arma.quaternion.clone() }, C: Coreo.variante(n, s), sem: s, peso: {}, hacia: Coreo.rumbo(n, hacia), esp: numero(s + 3) < 0.5, agarre: null };
    }
    const c = u.cae, K = c.C.K; c.tm = o.tm; OP.esp = c.esp; OP.hacia = c.hacia; OP.cae = null; OP.sem = c.sem; const h = u.z.h.arma, base = () => { h.position.copy(c.arma.p); h.quaternion.copy(c.arma.q); };
    if (!c.agarre) { base(); c.agarre = Coreo.agarre(T, u.z, Coreo.posar(T, u.z, K, K.arma.s, c.de, OP)); }
    base(); OP.cae = c.peso; u.S = Coreo.posar(T, u.z, K, o.tm, c.de, OP); if (o.tm > K.arma.s) Coreo.armaSuelta(u.z, u.S, c.agarre, K.arma, o.tm - K.arma.s);
    if (u.est) u.est.muerto = true; return;
  }
  u.cae = null;
  const o = f.o3, e = u.est || (u.est = {}), dt = e.t === undefined || o.t < e.t ? 0 : Math.min(0.1, o.t - e.t);
  if (e.de !== f) Object.assign(e, { de: f, hp: o.hp, retro: 0, golpe: 0, gl: 1, muerto: o.muerto, nace: 0, vx: 0, vz: 0, mov: 0 });
  e.t = o.t;
  if (o.flash && !e.fl) e.retro = 1; e.fl = o.flash; e.retro = Math.max(0, e.retro - dt * 9);
  if (o.hp < e.hp && !o.muerto) { e.golpe = 1; e.gl = -e.gl; } e.hp = o.hp; e.golpe = Math.max(0, e.golpe - dt * 4.5);
  if (e.muerto && !o.muerto) e.nace = 1; e.muerto = o.muerto; e.nace = Math.max(0, e.nace - dt * 1.4);
  const k = 1 - Math.exp(-dt * 8), v = Math.hypot(o.vx || 0, o.vz || 0);
  e.vx += ((o.vx || 0) - e.vx) * k; e.vz += ((o.vz || 0) - e.vz) * k; e.mov += (Math.min(1, v / 1.2) - e.mov) * k;
  const g = Math.sin(e.golpe * Math.PI) * e.golpe;
  // cada combatiente se para a su manera; baja el rifle al correr o al vigilar y lo sube para disparar o si le pegan
  if (e.v === undefined || e.quien !== o.nombre) { let h = 7; for (const c of String(o.nombre || o.color || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; e.quien = o.nombre; e.v = h % 4; e.bajo = 0; e.apunta = 1.5; }
  e.apunta = o.flash || e.golpe > 0.1 ? 1.8 : Math.max(0, e.apunta - dt);
  const quiere = e.apunta > 0 || o.muerto ? 0 : e.mov > 0.35 ? 1 : e.v & 1 ? 0.9 : 0;
  e.bajo += (quiere - e.bajo) * (1 - Math.exp(-dt * (quiere < e.bajo ? 16 : 4.5)));
  Poses.posarSoldado(u.z, { t: o.t + (f.wx || 0), paso: o.paso || 0, vx: e.vx, vz: e.vz, mov: e.mov, retro: e.retro, golpe: g, golpeLado: e.gl, muerto: o.muerto, tm: o.tm, lado: o.lado || 1, nace: Poses.suave(e.nace), v: e.v, bajo: o.flash ? 0 : e.bajo, mira: Math.sin(o.t * 0.7 + e.v * 1.9) * Math.max(0, Math.sin(o.t * 0.23 + e.v)) });
  if (o.re && o.re !== e.reDe) { e.reDe = o.re; e.re = { ...o.re, s: 0 }; } // el tiro que le di: lo acusa donde pegó
  if (e.re) { Coreo.acusar(T, u.z, e.re, true); if ((e.re.s += dt) > 1.2) e.re = null; }
}
function ubicarSoldado(u, f) {
  if (f.o3.rem) { ubicarRemate(u, f); return; }
  const o = f.o3; S0.setScalar(0.99); P0.set(f.wx, -OJO, -f.wz); const fr = Math.atan2(f.wx, -f.wz) - (o.rel || 0);
  Q0.setFromAxisAngle(V0.set(0, 1, 0), fr);
  if (u.cae) { ubicarCaida(u, 0.99); return; }
  if (o.muerto) { const a = Poses.suave((o.tm - 0.05) / 0.48) * 1.45, l = (o.lado || 1) * 0.5; Q0.multiply(Q1.setFromAxisAngle(V0.set(1, 0, -l).normalize(), a)); P0.y += 0.13 * Math.sin(a); }
}

// ---------------------------------------------------------------- remates (guerra/remates.js)
// f.o3.rem: { K: coreografía, q: segundos, golpe: [x, y, z] en el cuerpo de pie, grieta, calor, piedra, brasa, roto, fuerza,
//            arma: { s: cuándo la suelta, v, eje, gira }, orb, pic: por dónde lo rodea la cámara, eje: altura del giro, luz }
let ESC = null, QR = null;
function posarRemate(u, f) {
  const R = f.o3.rem, z = u.z; if (!QR) QR = new T.Quaternion();
  if (u.remDe !== R.K) { // con la postura de combate de antes, para que el golpe salga de ahí
    u.remDe = R.K; Poses.posarSoldado(z, { t: 1.3, paso: 0, vx: 0, vz: 0, mov: 0, retro: 0, golpe: 0, golpeLado: 1, muerto: false, tm: 0, lado: 1, nace: 0, v: 1, bajo: 0, mira: 0 });
    u.de = Coreo.copiar(z); u.arma0 = { p: z.h.arma.position.clone(), q: z.h.arma.quaternion.clone() }; u.agarre = null;
  }
  z.h.arma.position.copy(u.arma0.p); z.h.arma.quaternion.copy(u.arma0.q);
  const A = R.K.arma, lleva = (q) => { const k = Poses.suave((q - 0.02) / 0.16); if (k > 0) Coreo.enMano(T, z, k); };
  if (A && !u.agarre) { const s0 = Coreo.posar(T, z, R.K, A.s, u.de); lleva(A.s); u.agarre = Coreo.agarre(T, z, s0); z.h.arma.position.copy(u.arma0.p); z.h.arma.quaternion.copy(u.arma0.q); }
  const S = Coreo.posar(T, z, R.K, R.q, u.de); u.S = S; R.arma = 0;
  if (A && R.q > A.s) R.arma = Coreo.armaSuelta(z, S, u.agarre, A, R.q - A.s); else lleva(R.q);
}
function ubicarRemate(u, f) {
  const o = f.o3, R = o.rem, S = u.S; if (!ESC) ESC = new T.Matrix4();
  // el sitio y el frente del que cae: ahí se ubican también el polvo y las chispas
  S0.setScalar(0.99); Q0.setFromAxisAngle(V0.set(0, 1, 0), Math.atan2(f.wx, -f.wz) - (o.rel || 0) + (R.orb || 0)); u.fr = u.fr || new T.Matrix4(); u.fr.compose(P0.set(f.wx, -OJO, -f.wz), Q0, S0);
  if (R.pic) { // la cámara baja y mira hacia arriba: gira todo alrededor de su cuerpo
    const y = -OJO + (R.eje || 0.9), d = Math.hypot(f.wx, f.wz) || 1; ESC.makeTranslation(-f.wx, -y, f.wz).premultiply(MM.makeRotationAxis(V0.set(-f.wz / d, 0, -f.wx / d), R.pic)).premultiply(MM.makeTranslation(f.wx, y, -f.wz)); u.fr.premultiply(ESC);
  }
  P0.set(S.x, S.y, S.z); Q0.copy(S.q); S0.setScalar(1);
}
const VR = [], AJ = { t: 0, m: 17, k: 1 };
function vestirRemate(m, R) {
  const c = m.cap; if (!c || !c.uRem) return; const v = c.uRem.value;
  if (!R) { if (v.x || v.y || v.z || v.w) { v.set(0, 0, 0, 0); } return; }
  v.set(R.grieta || 0, R.piedra || 0, R.brasa || 0, R.roto || 0); c.uGol.value.set(R.golpe[0], R.golpe[1], R.golpe[2], R.calor || 0); c.uFuerza.value = R.fuerza || 1;
}
/** Después de ubicarlo: dónde quedaron el piso y el golpe, para los pedazos. */
function sitiosRemate(u, R) {
  while (VR.length < 3) VR.push(new T.Vector3()); u.frV = (u.frV || new T.Matrix4()).copy(MV).multiply(u.fr);
  VR[0].set(0, 0, 0).applyMatrix4(u.frV); VR[1].set(0, 1, 0).transformDirection(u.frV); VR[2].set(R.golpe[0], R.golpe[1], R.golpe[2]).sub(u.z.sitio[R.hueso] ? sitioQuieto(u.z, R.hueso) : V0.set(0, 0, 0)).applyMatrix4(u.z.h[R.hueso].matrixWorld);
  for (const n in u.m) { const c = u.m[n].cap; if (!c || !c.uRem) continue; c.uPisoM.value.copy(VR[0]); c.uArr.value.copy(VR[1]); c.uGolM.value.copy(VR[2]); }
}
function sitioQuieto(z, n) { let x = 0, y = 0, w = 0; for (let k = n; k; k = z.padre[k]) { x += z.sitio[k].x; y += z.sitio[k].y; w += z.sitio[k].z; } return (V0 = V0 || new T.Vector3()).set(x, y, w); }
/** La malla suelta en trozos: cada triángulo sabe a cuál pertenece. Se arma una vez (preparar en la sala, no en el golpe). */
function trozos(t, n) {
  const q = t.mallas[n]; if (q.rota) return q.rota;
  const g0 = q.geo[1], ini = g0.drawRange.start, cu = g0.drawRange.count, ix = g0.index, g = new T.BufferGeometry(), at = g0.attributes, P = new T.Vector3(), C = Mat.TROZO;
  const cen = new Float32Array(cu * 8), otros = {}, D = t.mide, HONDO = 0.05 / D[3];
  for (const k in at) { const a = at[k], A = a.isInterleavedBufferAttribute ? a.data.array : a.array, H = A.constructor; otros[k] = { a, arr: new H(cu * 2 * a.itemSize), A, paso: a.isInterleavedBufferAttribute ? a.data.stride : a.itemSize, de: a.isInterleavedBufferAttribute ? a.offset : 0 }; }
  for (let i = 0; i < cu; i += 3) {
    let x = 0, y = 0, z = 0;
    for (let j = 0; j < 3; j++) { const v = ix.getX(ini + i + j); P.fromBufferAttribute(at.position, v).applyMatrix4(q.o.bindMatrix); x += (P.x * D[3] + D[0]) / 3; y += (P.y * D[3] + D[1]) / 3; z += (P.z * D[3] + D[2]) / 3; for (const k in otros) { const w = otros[k]; for (let m = 0; m < w.a.itemSize; m++) w.arr[(i + j) * w.a.itemSize + m] = w.A[v * w.paso + w.de + m]; } }
    const c = Mat.trozo(x / C, y / C, z / C); for (let j = 0; j < 6; j++) { const m = (j < 3 ? i + j : cu + i + j - 3) * 4; cen[m] = c[0] * C; cen[m + 1] = c[1] * C; cen[m + 2] = c[2] * C; cen[m + 3] = j < 3 ? 0 : 1; }
    for (let j = 0; j < 3; j++) { // la cara de adentro: la misma, más hondo y al revés, para que el trozo tenga grosor
      const v = i + j, w = cu + i + (2 - j); for (const k in otros) { const o = otros[k], z = o.a.itemSize; for (let m = 0; m < z; m++) o.arr[w * z + m] = o.arr[v * z + m]; }
      const p = otros.position, no = otros.normal, tope = p.a.normalized ? (p.A instanceof Int16Array ? 32767 : 1) : 1, tn = no.A instanceof Int8Array ? 127 : no.A instanceof Int16Array ? 32767 : 1;
      for (let m = 0; m < 3; m++) { p.arr[w * 3 + m] = Math.max(-tope, Math.min(tope, p.arr[w * 3 + m] - no.arr[v * 3 + m] / tn * HONDO * tope)); no.arr[w * 3 + m] = -no.arr[v * 3 + m]; }
    }
  }
  for (const k in otros) g.setAttribute(k, new T.BufferAttribute(otros[k].arr, otros[k].a.itemSize, otros[k].a.normalized));
  g.setAttribute('aCentro', new T.BufferAttribute(cen, 4)); return (q.rota = g);
}
/** Deja listo lo que un remate necesita, para que el primero no se trabe. */
export function prepararRemates() { const t = tipos.soldado; if (!t || !I) return false; for (const n in t.mallas) trozos(t, n); return true; }
/** De metros alrededor del que cae (x a su derecha, z a su espalda) a la pantalla: { x, y, s } o null. */
function escena(f, x, y, z) {
  const t = tipos[f.T ? 'zombi' : 'soldado'], u = t && t.uso.get(f); if (!u || !u.sirve || !u.frV) return null;
  const p = V0.set(x, y, z).applyMatrix4(u.frV), d = -p.z; if (d < 0.1) return null; return { x: cam.cx + p.x / d * cam.focal, y: cam.cy - p.y / d * cam.focal, s: cam.focal / d };
}

/** Lo que hace sombra sobre el cuerpo: cabeza, antebrazos y arma (o el otro brazo). */
function capsula(u, i, a, b, r, k) {
  const h = u.z.h, A = V0.setFromMatrixPosition(h[a].matrixWorld), B = V1; if (b) B.setFromMatrixPosition(h[b].matrixWorld); else B.set(k[0], k[1], k[2]).applyMatrix4(h[a].matrixWorld);
  for (const n in u.m) { const c = u.m[n].cap; if (!c || !c.uCapA) continue; c.uCapA.value[i].set(A.x, A.y, A.z, r); c.uCapB.value[i].copy(B).sub(A); }
}
const comunes = (u) => { capsula(u, 0, 'cabeza', '', 0.085, [0, 0.13, 0]); capsula(u, 1, 'antebrazoD', 'manoD', 0.040); capsula(u, 2, 'antebrazoI', 'manoI', 0.040); };
/**
 * Dónde pegó la bala de verdad: el rayo de ese punto de la pantalla contra los huesos tal como están puestos, y de vuelta al
 * cuerpo de pie, que es donde se pinta la herida. Así queda bajo la mira aunque venga agachado o con el brazo alzado.
 */
const CARNE = { cabeza: [['cabeza', 0, 0.06, -0.01, 0, 0.13, -0.01, 0.098]], brazo: [], pierna: [], torso: [['pelvis', 0, 0, 0, 0, 0.14, 0, 0.165], ['vientre', 0, 0, 0, 0, 0.16, 0, 0.165], ['pecho', 0, 0, 0, 0, 0.20, 0, 0.175]] };
for (const l of ['D', 'I']) { CARNE.brazo.push(['brazo' + l, 'antebrazo' + l, 0.060], ['antebrazo' + l, 'mano' + l, 0.040]); CARNE.pierna.push(['muslo' + l, 'pierna' + l, 0.095], ['pierna' + l, 'pie' + l, 0.070]); }
const HE = { A: null, B: null, D: null, W: null, P: null };
function toca(e, px, py, zona) {
  const t = tipos.zombi, u = t && t.uso.get(e); if (!u || !u.sirve || !u.raiz || Visor.interno() !== I) return null; if (!HE.A) for (const k in HE) HE[k] = new T.Vector3();
  const { A, B, D, W, P } = HE, z = u.z; D.set((px - cam.cx) / cam.focal, -(py - cam.cy) / cam.focal, -1).normalize(); u.raiz.updateMatrixWorld(true);
  let mejor = 9, hu = '', rr = 0; for (const c of [...CARNE[zona], ...(zona === 'brazo' ? CARNE.torso : [])]) {
    const M0 = z.h[c[0]].matrixWorld; if (c.length > 3) { A.set(c[1], c[2], c[3]).applyMatrix4(M0); B.set(c[4], c[5], c[6]).applyMatrix4(M0); } else { A.setFromMatrixPosition(M0); B.setFromMatrixPosition(z.h[c[1]].matrixWorld); }
    B.sub(A); const r = c[c.length - 1], bb = B.dot(B), bd = B.dot(D), ab = A.dot(B), ad = A.dot(D), s = Math.max(0, Math.min(1, (bd * ad - ab) / (bb - bd * bd + 1e-6))); W.copy(A).addScaledVector(B, s); const q = W.dot(D); P.copy(D).multiplyScalar(q); const d = P.distanceTo(W) / r;
    if (d < mejor) { mejor = d; hu = c[0]; rr = r; HE.B2 = (HE.B2 || new T.Vector3()).copy(W).addScaledVector(P.sub(W), d > 0.85 ? 0.85 / d : 1).addScaledVector(D, -r * Math.sqrt(Math.max(0.1, 1 - Math.min(0.85, d) ** 2))); }
  }
  if (mejor > 2.6) return null; A.copy(HE.B2).applyMatrix4(MH.copy(z.h[hu].matrixWorld).invert()); const s = sitioQuieto(z, hu); return [A.x + s.x, A.y + s.y, A.z + s.z];
}
const HACER = {
  zombi: { sirve: (e) => !!CUERPO[e.T.id], alto: (e) => e.T.alto, ancho: (e) => (e.T.id === 'brute' ? 0.62 : 0.60), vestir: vestirZombi, posar: posarZombi, ubicar: ubicarZombi, piso: (e) => e.muerto, capsulas: comunes, fuego: () => null, vive: (e) => (e.muerto ? Math.max(0, 1 - e.tm * 0.25) : 1) },
  soldado: { sirve: (f) => !!f.o3, alto: () => 1.8, ancho: () => 0.5, vestir: vestirSoldado, posar: posarSoldado, ubicar: ubicarSoldado, piso: (f) => f.o3.muerto,
    capsulas: (u) => { comunes(u); capsula(u, 3, 'arma', '', 0.034, [0, 0.03, -0.45]); }, fuego: (u, f) => (f.o3.flash && !f.o3.muerto ? V1.set(0, 0.06, -0.62).applyMatrix4(u.z.h.arma.matrixWorld) : null), vive: () => 1 },
};

// ---------------------------------------------------------------- recuadro, nitidez y apoyo
// Lo que envuelve a la figura: [hueso, x, y, z, radio], en metros.
const BORDES = [['cabeza', 0, 0.10, 0, 0.19], ['pecho', 0, 0.06, 0, 0.30], ['pelvis', 0, 0, 0, 0.25]];
for (const l of ['D', 'I']) BORDES.push(['antebrazo' + l, 0, 0, 0, 0.16], ['mano' + l, 0, 0, 0, 0.22], ['pierna' + l, 0, 0, 0, 0.15], ['pie' + l, 0, -0.03, -0.06, 0.18]);
const BORDES_S = [...BORDES, ['arma', 0, 0.03, -0.78, 0.10], ['arma', 0, 0, 0.30, 0.14]];
let bx0, bx1, by0, by1;
function entra(p, r) {
  const d = -p.z; if (d < -r) return; const k = cam.focal / Math.max(0.12, d - r), c = cam.focal / Math.max(0.12, d), x = cam.cx + p.x * c, y = cam.cy - p.y * c;
  bx0 = Math.min(bx0, x - r * k); bx1 = Math.max(bx1, x + r * k); by0 = Math.min(by0, y - r * k); by1 = Math.max(by1, y + r * k);
}
function ajustar(u, q, esc, tipo) {
  bx0 = by0 = 1e9; bx1 = by1 = -1e9; const g = esc * (q.e.T && q.e.T.id === 'brute' ? 1.3 : 1);
  for (const [n, x, y, z, r] of tipo === 'soldado' ? BORDES_S : BORDES) {
    const h = u.z.h[n]; if (!h) continue; entra(V0.set(x, y, z).applyMatrix4(h.matrixWorld), r * g);
    if (q.som > 0 && (n === 'cabeza' || n === 'pecho' || n === 'manoD' || n === 'manoI' || n === 'arma')) { // su sombra en el piso (se desvanece a 0,8 m de los pies)
      V1.setFromMatrixPosition(h.matrixWorld); const al = altoDe(V1); V1.x += MV.elements[4] * -al; V1.y += MV.elements[5] * -al; V1.z += MV.elements[6] * -al;
      const s = Math.min(al, 1.9); V1.x += s * (MV.elements[0] * CORRE[0] + MV.elements[8] * CORRE[1]); V1.y += s * (MV.elements[1] * CORRE[0] + MV.elements[9] * CORRE[1]); V1.z += s * (MV.elements[2] * CORRE[0] + MV.elements[10] * CORRE[1]); entra(V1, r * g);
    }
  }
  let x0 = Math.max(-8, bx0), x1 = Math.min(cam.W + 8, bx1), y0 = Math.max(-8, by0), y1 = Math.min(cam.H + 8, by1);
  q.nada = !(x1 - x0 >= 2 && y1 - y0 >= 2); if (q.nada) { x1 = x0 + 4; y1 = y0 + 4; if (!(x0 < 1e8)) { x0 = y0 = 0; x1 = y1 = 4; } } // no se ve ni un pedazo
  q.x0 = x0; q.y0 = y0; q.w = x1 - x0; q.h = y1 - y0;
}
/** Metros sobre el piso de un punto de la escena (MV trae el arriba del mundo en su segunda columna). */
const altoDe = (p) => p.x * MV.elements[4] + p.y * MV.elements[5] + p.z * MV.elements[6] + OJO;
// Dónde toca o casi toca el piso: [hueso, x, y, z]. Con esto enemies.js pone las manchas de contacto bajo el cuerpo de verdad.
const APOYO = [['pieD', 0, 0, -0.05], ['pieI', 0, 0, -0.05], ['pelvis', 0, 0, 0], ['pecho', 0, 0.05, 0], ['cabeza', 0, 0.1, 0], ['piernaD', 0, 0, 0], ['piernaI', 0, 0, 0]];
function apoyar(u) { // en metros del juego: x, z, alto
  const A = u.A; for (let i = 0; i < APOYO.length; i++) {
    const a = APOYO[i], p = V0.set(a[1], a[2], a[3]).applyMatrix4(u.z.h[a[0]].matrixWorld), o = i * 4;
    A[o] = cam.rx * p.x + cam.ux * p.y - cam.fx * p.z; A[o + 1] = cam.rz * p.x + cam.uz * p.y - cam.fz * p.z; A[o + 2] = Math.max(0, altoDe(p));
  }
}
/** Para pruebas: dónde quedó cada figura en el lienzo. */
export function recuadros(tipo) { const t = tipos[tipo], l = []; if (t) for (const u of t.uso.values()) if (u.sirve) l.push(u.r); return l; }
function apoyo(tipo, e) { const t = tipos[tipo], u = t && t.uso.get(e); return u && u.sirve ? u.A : null; }
// Cada figura tiene su nitidez: todas comparten el lienzo, pero una tirada en el piso pide la mitad y una chica, de lejos,
// un poco más (le cuesta poco y es donde más se nota). Lo que se reparte sube de a poco y baja solo lo justo, sin saltos.
const LIBRE = Array.from({ length: 40 }, () => [0, 0, 0, 0]);
function caben(v, LADO) { // cada recuadro va al hueco donde menos sobra, y lo que queda se parte en dos huecos
  let n = 1; LIBRE[0][0] = LIBRE[0][1] = 0; LIBRE[0][2] = LIBRE[0][3] = LADO;
  for (const q of v) {
    const w = q.cw + 2, h = q.ch + 2; let m = -1, s = 1e9;
    for (let i = 0; i < n; i++) { const L = LIBRE[i], c = Math.min(L[2] - w, L[3] - h); if (c >= 0 && c < s) { s = c; m = i; } }
    if (m < 0) return false;
    const L = LIBRE[m], x = L[0], y = L[1], a = L[2] - w, b = L[3] - h, M = LIBRE[n]; q.x = x; q.y = y;
    if (a > b) { M[0] = x + w; M[1] = y; M[2] = a; M[3] = L[3]; L[1] = y + h; L[2] = w; L[3] = b; } else { M[0] = x; M[1] = y + h; M[2] = L[2]; M[3] = b; L[0] = x + w; L[2] = a; L[3] = h; } n++;
  }
  return true;
}
const LLENO = 0.50, LLENO_LIGERA = 0.42; // cuánto del lienzo se pinta como mucho: más que eso ya no se nota y le pesa al celular
function repartir(t, v, LADO, tope2, k0) {
  for (const q of v) { const p = q.nada ? 0.1 : (q.e.muerto || (q.e.o3 && q.e.o3.muerto) ? 0.5 : 1) * Math.max(1, Math.min(1.35, Math.pow(420 / (q.a * tope2), 0.35))), u = q.u; u.nit = u.nit ? u.nit + (p - u.nit) * 0.10 : p; }
  for (const q of v) q.max = q.e.o3 && q.e.o3.rem ? 1 : Math.max(0.75, Math.min(1, 430 / q.a)); // muy de cerca la textura ya no da más detalle: pintarla más fina solo gasta
  const prueba = (l) => { let s = 0; for (const q of v) { q.k = Math.min(tope2 * q.max, l * q.u.nit) * k0; q.cw = Math.ceil(q.w * q.k); q.ch = Math.ceil(q.h * q.k); s += q.cw * q.ch; } return (s < (I.ligera ? LLENO_LIGERA : LLENO) * LADO * LADO || LADO > LADO0) && caben(v, LADO); };
  v.sort((a, b) => b.w * b.h - a.w * a.h); const MAX2 = tope2 * 2; let l = Math.min(MAX2, t.reparto || MAX2), cabe = prueba(l);
  if (cabe && l < MAX2) { if (prueba(Math.min(MAX2, l * 1.08))) l = Math.min(MAX2, l * 1.02); cabe = prueba(l); }
  for (let n = 0; n < 110 && !cabe; n++) cabe = prueba(l *= 0.975);
  t.reparto = l; medidas.nitMin = 9; medidas.nitMax = 0; for (const q of v) { if (!q.nada) { medidas.nitMin = Math.min(medidas.nitMin, q.k); medidas.nitMax = Math.max(medidas.nitMax, q.k); } q.w = q.cw / q.k; q.h = q.ch / q.k; } return cabe;
}

// ---------------------------------------------------------------- cuadro
/** Pinta de una vez las figuras que se ven. escala: píxeles del lienzo del juego por px de pantalla. */
function cuadro(tipo, lista, escala) {
  const t = tipos[tipo]; if (!t || !I || Visor.interno() !== I) return;
  t.de = null; // de dónde se copian: del lienzo compartido, salvo que otro tipo lo vaya a borrar
  const H = HACER[tipo], t0 = performance.now(), { r, escena, cam3 } = I;
  if (!Q0) { MH = new T.Matrix4(); QF = new T.Quaternion(); Q0 = new T.Quaternion(); Q1 = new T.Quaternion(); V0 = new T.Vector3(); S0 = new T.Vector3(); P0 = new T.Vector3(); MV = new T.Matrix4(); MM = new T.Matrix4(); M3 = new T.Matrix3(); V1 = new T.Vector3(); }
  if (!SO || SO.T !== T) SO = Object.assign(Mat.sombra(T), { T });
  const v = [];
  for (const e of lista) {
    if (!e.vis || !H.sirve(e)) continue;
    if (e.o3 && e.o3.rem) { v.length = 0; v.push({ e, som: e.o3.rem.sombra === undefined ? 0.5 : e.o3.rem.sombra, x0: 0, y0: 0, w: cam.W, h: cam.H, a: 1.8 * e.s, orden: -9 }); break; }
    const a = H.alto(e) * e.s, piso = H.piso(e), an = piso ? 1.35 : H.ancho(e), sube = e.rem ? 2.1 : 1.45;
    const z = e.s > 0 ? cam.focal / e.s : 9, c = z < 2.6 ? Math.min(4, z / Math.max(0.2, z - 0.75)) : 1; // muy cerca, los brazos estirados se ven mucho más grandes que el cuerpo
    const x0 = Math.max(-8, e.sx - a * an * c), x1 = Math.min(cam.W + 8, e.sx + a * an * c), y0 = Math.max(-8, e.sy - a * (piso ? sube : 1.14) * (c > 1 ? 1.15 : 1)), y1 = Math.min(cam.H + 8, e.sy + a * (piso ? 0.75 : c > 1 ? 1.2 : 0.30));
    if (x1 - x0 >= 4 && y1 - y0 >= 4) v.push({ e, som: 0.46 * H.vive(e), x0, y0, w: x1 - x0, h: y1 - y0, a, orden: e.d - (t.uso.has(e) ? 1.5 : 0) + (piso ? 3 : 0) }); // la que ya va en 3D no cambia de dibujo a cada rato
  }
  if (v.length > tope) { v.sort((a, b) => a.orden - b.orden); v.length = tope; }
  for (const [e, u] of t.uso) if (!v.some((x) => x.e === e)) { u.sirve = false; if (lista.indexOf(e) < 0 || t.uso.size > tope * 2) { u.est = null; t.libres.push(u); t.uso.delete(e); } }
  medidas.figuras = v.length; medidas.dibujos = medidas.triangulos = 0;
  if (!v.length) return;
  // la cámara se queda quieta y se mueve el mundo: así la luz medida del cuarto llega igual al arma y a las figuras
  MV.set(cam.rx, 0, -cam.rz, 0, cam.ux, cam.uy, -cam.uz, 0, -cam.fx, -cam.fy, cam.fz, 0, 0, 0, 0, 1);
  const Re0 = v[0].e.o3 && v[0].e.o3.rem, LADO = Re0 && !I.ligera ? LADO_ESCENA : LADO0, tope2 = Math.min(escala || 1, I.ligera ? 1.4 : 2);
  // primero la postura de todas: con los huesos ya en su sitio el recuadro se ajusta al cuerpo y el lienzo alcanza para más nitidez
  for (const q of v) {
    const e = q.e; let u = t.uso.get(e);
    if (!u) { u = t.libres.pop() || copia(t); u.nit = 0; t.uso.set(e, u); }
    q.u = u; u.par = !u.par; if (q.a * Math.min(1.5, tope2) > LEJOS[1] || u.par || !u.sirve) H.posar(u, e); H.ubicar(u, e); // de lejos, la postura va a medio ritmo
    u.mm.compose(P0, Q0, S0); u.raiz.matrix.copy(MV); if (Re0) u.raiz.matrix.multiply(u.fr); u.raiz.matrix.multiply(u.mm); u.raiz.matrixWorldNeedsUpdate = true; u.raiz.updateMatrixWorld(true);
    if (!Re0) { apoyar(u); if (!e.rem) ajustar(u, q, S0.y, tipo); }
  }
  if (Re0) { const ms = t0 - AJ.t; AJ.t = t0; if (ms > 0 && ms < 200) { AJ.m += (ms - AJ.m) * 0.12; if (AJ.m > 27 && AJ.k > 0.55) { AJ.k *= 0.85; AJ.m = 18; } } } // si el remate va lento, menos nitidez: que no se trabe
  if (!repartir(t, v, LADO, tope2, Re0 ? AJ.k : 1)) { for (const u of t.uso.values()) u.sirve = false; return; }
  if (tipo === 'zombi' && intercalar.lista && tipos.soldado) guardarAparte(tipos.soldado);
  const alto = Visor.reservar(LADO), quien = Visor.entrar(); // alto real del lienzo: WebGL cuenta desde abajo
  cam3.near = 0.05; cam3.far = 60; cam3.fov = 2 * Math.atan(cam.H / 2 / cam.focal) * 180 / Math.PI; cam3.aspect = cam.W / cam.H;
  lugarCuadro(); if (COMUN.luz) COMUN.giro.value.setFromMatrix4(MV).transpose();
  r.autoClear = false; r.setScissorTest(false); r.setViewport(0, 0, LADO, alto); r.clear(); r.setScissorTest(true);
  let sombras = 0; // solo las cuatro más grandes (dos en gama baja) proyectan su figura; las demás llevan la mancha de siempre
  try {
    for (const q of v) {
      const e = q.e, u = q.u, Re = e.o3 && e.o3.rem, px = Re ? 999 : q.a * Math.min(1.5, q.k) * Math.min(1, 5 / (v.length + 1)), lod = px > LEJOS[0] ? 0 : px > LEJOS[1] ? 1 : 2;
      H.vestir(t, u, e, lod); if (tipo === 'zombi') { const s = u.sucio * Math.max(0, Math.min(1, px / 130 - 1.77)); for (const n in u.m) u.m[n].cap.uMugre.value.y = s; } // la mugre solo de cerca, y entra de a poco
      if (!I.ligera) { for (const n in u.m) u.m[n].cap.uCerca.value = lod ? 0 : 1; if (!lod) H.capsulas(u); }
      if (e.rem && u.cae) sitiosRemate(u, e.rem); lugarFigura(u, e.wx, e.wz, !!e.o3 && !Re); I.luz.disparo(H.fuego(u, e)); if (Re) { sitiosRemate(u, Re); if (Re.luz) { if (Re.luz.golpe) Re.luz.golpe.p = VR[2]; I.luz.escena(Re.luz); } }
      const y = alto - q.y - q.ch;
      r.setViewport(q.x, y, q.cw, q.ch); r.setScissor(q.x, y, q.cw, q.ch);
      cam3.setViewOffset(cam.W, cam.H, q.x0 - (cam.cx - cam.W / 2), q.y0 - (cam.cy - cam.H / 2), q.w, q.h);
      escena.add(u.raiz);
      if (q.som > 0 && lod < 2 && sombras++ < (I.ligera ? 2 : 4)) { // primero la sombra del piso, con la malla más liviana
        SO.u.uFuerza.value = q.som; if (Re) { SO.u.uSuelo.value.set(u.S.p.x, 0.004, u.S.p.z).applyMatrix4(u.frV); SO.u.uArriba.value.copy(VR[1]); } else { if (u.cae) V0.set(0, 0.96, 0).applyMatrix4(u.mm); SO.u.uSuelo.value.set(u.cae ? V0.x : e.wx, -OJO + 0.004, u.cae ? V0.z : -e.wz).applyMatrix4(MV); SO.u.uArriba.value.set(0, 1, 0).transformDirection(MV); } SO.u.uCorre.value.set(Re && Re.luz ? -Re.luz.sol[0] * 0.5 : CORRE[0], 0, Re && Re.luz ? 0.35 : CORRE[1]).applyMatrix3(M3.setFromMatrix4(MV));
        const c = u.m.cuerpo, ma = c.material, ge = c.geometry, l = t.mallas.cuerpo, oc = []; for (const n in u.m) if (n !== 'cuerpo' && u.m[n].visible) { u.m[n].visible = false; oc.push(u.m[n]); }
        c.material = SO.m; c.geometry = (ge.gordo ? l.gordo : l.geo)[l.geo.length - 1]; r.render(escena, cam3); medidas.dibujos += r.info.render.calls; medidas.triangulos += r.info.render.triangles;
        c.material = ma; c.geometry = ge; for (const x of oc) x.visible = true;
      }
      r.render(escena, cam3); escena.remove(u.raiz); if (Re && Re.luz) I.luz.escena(null);
      medidas.dibujos += r.info.render.calls; medidas.triangulos += r.info.render.triangles;
      u.sirve = true; u.r = q;
    }
  } finally { I.luz.disparo(null); r.autoClear = true; Visor.salir(quien); }
  medidas.ms += (performance.now() - t0 - medidas.ms) * 0.05;
}
/** Una foto aparte de una figura que ya quedó quieta: { img, x, y, w, h } en la pantalla, o null si no se ve entera. */
function recorte(e) {
  const t = tipos.zombi, u = t && t.uso.get(e); if (!u || !u.sirve || !u.r || Visor.interno() !== I) return null; const q = u.r;
  if (e.sx - 1.1 * e.s < 0 || e.sx + 1.1 * e.s > cam.W || e.sy + 0.5 * e.s > cam.H) return null;
  const k = Math.min(1, 420 / Math.max(q.cw, q.ch)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(q.cw * k)); c.height = Math.max(1, Math.round(q.ch * k)); const x = c.getContext && c.getContext('2d'); if (!x) return null;
  x.drawImage(t.de || imagen(), q.x, q.y, q.cw, q.ch, 0, 0, c.width, c.height); return { img: c, x: q.x0, y: q.y0, w: q.w, h: q.h };
}
/** Copia una figura ya pintada. false = no está: sale el dibujo de siempre. */
function pintar(tipo, ctx, e) {
  const t = tipos[tipo], u = t && t.uso.get(e);
  if (!u || !u.sirve || Visor.interno() !== I) return false;
  const q = u.r; if (q.nada) return true; ctx.drawImage(t.de || imagen(), q.x, q.y, q.cw, q.ch, q.x0, q.y0, q.w, q.h);
  return true;
}
/** Punto de un hueso en la pantalla: { x, y, s } con s en px por metro. null si no está en 3D. */
export function punto(tipo, e, hueso, x, y, z) {
  const t = tipos[tipo], u = t && t.uso.get(e); if (!u || !u.sirve) return null;
  u.raiz.updateMatrixWorld(true); const p = V0.set(x, y, z).applyMatrix4(u.z.h[hueso].matrixWorld), d = -p.z; if (d < 0.1) return null;
  return { x: cam.cx + p.x / d * cam.focal, y: cam.cy - p.y / d * cam.focal, s: cam.focal / d };
}
/** Boca del rifle del combatiente, para el fogonazo. */
function boca(f) { return punto('soldado', f, 'arma', 0, 0.038, -0.52); }
