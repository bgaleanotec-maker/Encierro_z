// Entrada de la destrucción: se descarga con la primera partida (game.js) y se engancha al juego en puntos fijos.
// Quitar esta carpeta o abrir con ?destruccion=no deja el juego como estaba: nadie más la importa.
//   sitio.js     contra qué pega cada bala, y los dos marcos (tu casa y la arena)
//   huellas.js   huecos, polvo, pedazos y explosiones      objetos.js   barriles, cajas y muros
//   tiro.js      cómo se siente el arma                    sonidos.js   cómo suena lo que se rompe
import { cam, OJO } from '../world.js';
import { wrap } from '../aim.js';
import { capaTiro } from '../gun.js';
import { Des, chispas, contarImpacto } from '../fx.js';
import * as Z from '../enemies.js';
import * as Gr from '../granadas.js';
import * as S from '../audio.js';
import { G } from '../game.js';
import { limite, calibrado } from '../calibracion.js';
import { calidad } from '../armas/calidad.js';
import * as Arte from './arte.js';
import * as Tiro from './tiro.js';
import * as Sitio from './sitio.js';
import { color3d } from './lugar3d.js';
import { lugarActual } from '../mundo3d/vista.js';
import * as Hu from './huellas.js';
import * as Ob from './objetos.js';
import * as So from './sonidos.js';

export { Arte, Tiro, Sitio, Hu, Ob, So };
const panDe = (x, z) => Math.sin(wrap(Math.atan2(x, z) - cam.yaw)), az = (a, b) => a + Math.random() * (b - a);
const listo = () => Arte.listo();
let enviar = null; // en Guerra: avisa a los demás que rompí la cosa número i

export function enganchar() { Arte.alLlegar.f = Hu.preparar; Arte.traer(); Hu.preparar(); capaTiro.m = Tiro; Des.m = capa; So.preparar(); }
export function soltar() { capaTiro.m = null; Des.m = null; vaciar(); }
export function vaciar() { Tiro.reiniciar(); Hu.vaciar(); Ob.vaciar(); Sitio.ponerMarco(0, 0, 0); enviar = null; }

let centro = null;
const avisa = {
  sonar(mat, o) { const q = Sitio.aqui(o.x, o.z); So.tocar(mat, panDe(q.x, q.z), o.d || 4); },
  romper(o, mia) {
    if (o.roto) return;
    const q = Sitio.aqui(o.x, o.z), x = q.x, z = q.z;
    if (mia && enviar) enviar(o.i);
    // El centro de la explosión que lo rompió, en la arena (como o.x, o.z): los pedazos salen hacia afuera. Un barril es su propio centro. null: lo rompió una bala.
    const c = o.tipo === 'barril' ? { x: o.x, z: o.z } : centro, antes = centro; Hu.soplar(c); Ob.deshacer(o, c); Hu.soplar(antes);
    if (o.tipo === 'barril') Gr.estallar(x, -OJO + 0.35, z, !mia); // la misma cuenta de daño que una granada
    else So.tocar(o.tipo === 'caja' ? 'astillas' : 'derrumbe', panDe(x, z), Math.hypot(x, z), 1, 0.35);
  },
};
Hu.alCaer((b) => { if (Math.random() < 0.5) { const q = b.datos.l ? b : Sitio.aqui(b.x, b.z); So.tocar('cae', panDe(q.x, q.z), Math.hypot(q.x, q.z), 0.5, 0.1); } });

const lista = [], capaP = { antes: null };
const pintarUno = (ctx, f) => { if (f.pinta) f.pinta(ctx); else capaP.antes(ctx, f); };
/** Lo que el juego llama. Si falta (o falla), fx.js y enemies.js hacen lo de siempre. */
export const capa = {
  listo,
  cosas: Ob.lista, aqui: Sitio.aqui, // para que los zombis les den la vuelta (enemies.js: rodear)
  /** Bala que no dio en nadie: hueco, polvo y pedazos donde pegue. */
  fallo(px, py, fuerza) {
    if (!listo()) return false;
    const u = Sitio.direccion(px, py), s = Sitio.superficie(u.x, u.y, u.z); if (!s) return true; // al cielo
    const suena = Hu.impacto(s, fuerza || 1, s.l ? Sitio.colorEn(px, py) : null);
    if (suena) So.tocar(suena, panDe(s.x, s.z), s.d, 0.75);
    return true;
  },
  /** ¿Un barril, una caja o un muro para la bala? Entonces la recibe y devuelve true. */
  tapa(px, py, def) {
    if (!listo() || !Ob.lista.length) return false;
    const k = Ob.tocar(px, py); if (!k || Ob.zombiAntes(px, py, k.o.prof)) return false;
    if (G.modo && G.modo.blancos) { let antes = false; G.modo.blancos((hx, hy, hr, x0, y0, x1, y1, d) => { if (d < k.o.d && px >= x0 && px <= x1 && py >= y0 && py <= y1) antes = true; }); if (antes) return false; }
    Ob.golpear(k, def.dano, avisa); return true;
  },
  /** Granada o barril. Devuelve true si la pintó esta capa. */
  explosion(x, y, z, k) {
    if (!listo()) return false;
    Hu.explosion(x, y, z, k || 1, capa.fuerte); Hu.empujar(x, y, z, 4.5, 5.5);
    const q = Sitio.alla(x, z), antes = centro; centro = { x: q.x, z: q.z }; Hu.soplar(centro);
    try { Ob.onda(x, z, 2.6, avisa, !capa.ajena); } finally { centro = antes; Hu.soplar(antes); } return true;
  },
  fuerte: true, // ¿cabe otro destello grande en este segundo? Lo pone granadas.js
  ajena: false, // la explosión es de otro jugador: lo que rompa y el daño los decide su celular (granadas.js)
  sonidoExplosion(pan, dist) { const L = lugarActual(); return So.estallar(pan, dist, Sitio.enCasa() || (!!L && (L.id === 'hospital' || L.id === 'casa'))); },
  /** Bala en un rival: polvo y fibra del chaleco (y chispa en el casco), sin sangre. (nx, nz): hacia dónde iba la bala. */
  chaleco(x, y, z, nx, nz, cabeza) {
    if (!listo()) return false;
    const q = Sitio.alla(x, z), X = q.x, Q = q.z, c = cabeza ? Hu.TONO.concreto : Hu.TONO.fibra, f = (cabeza ? 0.7 : 1) * Math.max(1, Math.hypot(x, z) / 7);
    // en ráfaga el polvo sale a los lados del cuerpo y dura menos: si no, se junta encima y el rival queda como borrado (fx.js: contarImpacto)
    const s = contarImpacto(x, z), k = s.k, e = Math.random() < 0.5 ? -1 : 1, r = e * k * (cabeza ? 0.15 : 0.22), v = e * k * 1.3, m = Sitio.marco, ux = nz * m.c - nx * m.s, uz = -nx * m.c - nz * m.s;
    if (s.n < 3) Hu.nube(X + ux * r, y, Q + uz * r, az(-1, 1) * (1 - k) + ux * v, az(0.3, 1.1), az(-1, 1) * (1 - k) + uz * v, 0.05 * f, 0.85, 0.4, c, false, 1.1 * f * (1 - 0.3 * k), 0);
    if (calidad() > 0 && s.n < 2 && k < 0.5) Hu.nube(X, y, Q, az(-0.3, 0.3), 0.2, az(-0.3, 0.3), 0.09 * f, 0.5, 1.3, c, false, 0.3 * f, 0.04);
    if (cabeza) chispas(x, y, z, 6, true); else Hu.pedazos(X, y, Q, -nx * 0.5, 0.5, -nz * 0.5, 2, 2, 'fibra', 0.05, false, 1.4);
    return cabeza ? 'casco' : true;
  },
  /** El tiro de un rival que falló cerca: pega en lo que hay delante de ti. Lo inventa cada celular; no viaja nada por la red. */
  tiroAjeno(rumbo) {
    if (!listo() || Math.random() > 0.6) return;
    const a = cam.yaw + az(-0.5, 0.5), dy = az(-0.75, -0.16), h = Math.sqrt(1 - dy * dy), s = Sitio.superficie(Math.sin(a) * h, dy, Math.cos(a) * h); if (!s || s.d < 1.2) return;
    const suena = Hu.impacto(s, 1, color3d(Math.sin(a) * h, dy, Math.cos(a) * h)); if (suena) So.tocar(suena, panDe(s.x, s.z), s.d, 0.75);
  },
  dibujarSuelo(ctx, dt) { if (listo()) Hu.dibujarSuelo(ctx, dt); },
  /** Justo antes de los zombis: lo de esta capa se mezcla con ellos y con los rivales, por distancia. */
  intercalar(dt) {
    if (!listo()) return;
    lista.length = 0; const L = Z.intercalar.lista; if (L) for (const f of L) lista.push(f);
    capaP.antes = Z.intercalar.pintar; Ob.maquetar(dt, lista); Hu.juntar(lista); if (!lista.length) return;
    lista.sort((a, b) => b.prof - a.prof); capa.eran = L; Z.intercalar.lista = lista; Z.intercalar.pintar = pintarUno;
  },
  despues(ctx) {
    if (Z.intercalar.pintar === pintarUno) { Z.intercalar.lista = capa.eran; Z.intercalar.pintar = capaP.antes; if (!Z.intercalar.hecho) for (const f of lista) if (f.pinta) f.pinta(ctx); if (!capa.eran) Z.intercalar.hecho = false; }
    if (listo()) Ob.llamas(ctx);
  },
  eran: null,
  actualizar(dt) { Hu.actualizar(dt); Ob.actualizar(dt, avisa); },
  vaciar, soltarDibujos() { Hu.soltarDibujos(); Ob.soltarDibujos(); },
  /** Zombis: antes de cada oleada se reponen las cosas rotas, al frente y a los lados de la mira, nunca en medio. */
  oleada(n) {
    Ob.quitarRotas(); if (G.modo) return;
    const frente = Z.mundo.frente === null || Z.mundo.frente === undefined ? cam.yaw : Z.mundo.frente, arco = Math.min(1.25, Z.mundo.arco * 0.85), cupo = Math.min([2, 3, 4][calidad()], 1 + n), T = ['barril', 'caja', 'barril', 'muro', 'caja', 'barril'];
    for (let i = 0, k = 0; Ob.sanas() < cupo && k < 24; k++) {
      const lado = (Ob.sanas() + n) % 2 ? 1 : -1, a = wrap(frente + lado * az(0.24, arco)), max = Sitio.enCasa() ? (calibrado() ? limite(a) - 0.45 : 3.8) : 7, d = Math.min(max, az(3.3, 6)); if (d < 2) continue;
      const x = Math.sin(a) * d, z = Math.cos(a) * d; if (Ob.lista.some((o) => Math.hypot(Sitio.aqui(o.x, o.z).x - x, Sitio.aqui(o.x, o.z).z - z) < 1.25)) continue;
      Ob.poner(d < 3.2 && T[(n + i) % 6] === 'barril' ? 'caja' : T[(n + i++) % 6], x, z); // un barril siempre queda fuera del alcance de su propia explosión
    }
  },
  /** Guerra: las mismas cosas en el mismo sitio en todos los celulares, a partir del número de la partida. */
  arena(partida, rotas, manda, cerca) { // cerca: duelo a 12 m (versus.js, REGLAS_DUELO)
    Hu.vaciar(); Ob.vaciar(); enviar = manda || null; if (!partida) return;
    let s = (partida * 48271) % 2147483647; const r = () => (s = (s * 48271) % 2147483647) / 2147483647, giro = r() * Math.PI, T = ['muro', 'barril', 'caja', 'barril'];
    for (let i = 0; i < 4; i++) { const a = giro + i * Math.PI / 4 + (r() - 0.5) * 0.3, d = cerca ? 1.8 + r() * 1.3 : 2.6 + r() * 3.4, x = Math.sin(a) * d, z = Math.cos(a) * d; Ob.poner(T[i], x, z, true); Ob.poner(T[i], -x, -z, true); } // cada cosa y su reflejo: ningún lado sale con ventaja
    if (rotas) Ob.ponerRotas(rotas);
  },
  ponerMarco: Sitio.ponerMarco,
  rotas: () => Ob.rotas(),
  /** Otro jugador rompió la cosa i. */
  rompieron(i) { const o = Ob.lista[i]; if (o && !o.roto) avisa.romper(o, false); },
};
// las cosas en 3D toman su foto aquí, antes de que zombis y rivales usen el mismo WebGL (cosas3d.js)
{ const suelo = capa.dibujarSuelo; capa.dibujarSuelo = (ctx, dt) => { suelo(ctx, dt); if (listo()) Ob.suelo(ctx, dt); }; }
