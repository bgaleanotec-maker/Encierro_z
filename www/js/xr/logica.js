// Reglas del modo AR, sin WebXR ni three.js: escanear el piso, colocar la Puerta y las misiones,
// oleadas de zombis que caminan por el piso real hacia el jugador, disparo por rayo y límite de área.
// Todo en metros, en el espacio 'local-floor' de la sesión.
import { normalizar, distPiso, rayoEsfera } from './mat.js';
import * as Pl from './planos.js';

export const FASES = ['escanear', 'colocar', 'jugar', 'fin'];
export const TIPOS_MISION = ['botiquin', 'municion', 'generador'];

const DEF = {
  radioSeguro: 3,          // metros desde el punto de inicio antes de pausar
  maxMisiones: 3,
  vida: 100,
  framesPisoEstable: 20,   // cuadros seguidos con piso válido para pasar a "colocar"
  pisoMaxY: 0.35,           // en 'local-floor' el piso está cerca de y = 0…
  alturaMinBajoCamara: 1.0, // …o al menos 1 m bajo el celular (descarta mesas y camas)
  normalMinima: 0.85,      // coseno: la superficie debe mirar hacia arriba
  distanciaAtaque: 0.65,
  danoZombi: 8,
  cadenciaAtaque: 1.1,
  vidaZombi: 3,
  multCabeza: 2.5,
  pausaEntreOleadas: 4,
  maxSimultaneos: 6,
  radioMision: 0.6,
  tiempoGenerador: 3,
  duracionSurgir: 1.2,
  duracionMorir: 1.3,
};

// Esferas de impacto relativas a los pies del zombi (altura en m para escala 1).
// Esferas de impacto: alto (y) y cuánto van hacia donde mira el zombi (adelante), en m para escala 1.
// El zombi camina inclinado, así que cabeza y torso van adelantados; los valores salen del modelo 3D
// (tests/xr/modelo-zombi.mjs comprueba que coinciden con lo que se dibuja).
const POSTURAS = {
  normal: { cabeza: [1.685, 0.195], torso: [1.27, 0.06] },
  corredor: { cabeza: [1.62, 0.345], torso: [1.25, 0.12] },
  atacar: { cabeza: [1.65, 0.285], torso: [1.26, 0.1] },
};
export const ESFERAS = [
  { parte: 'cabeza', r: 0.15 },
  { parte: 'torso', r: 0.26 },
  { parte: 'cadera', y: 0.9, adelante: 0, r: 0.22 },
  { parte: 'piernas', y: 0.45, adelante: 0, r: 0.2 },
];

export class LogicaAR {
  constructor(opciones = {}, emitir = () => {}) {
    this.o = Object.assign({}, DEF, opciones);
    this.emitir = emitir;
    this.rng = this.o.rng || Math.random;
    this.fase = 'escanear';
    this.estable = 0;
    this.reticula = null;            // { pos, normal, valida }
    this.puerta = null;              // { id, pos }
    this.misiones = [];              // { id, tipo, pos, hecha, progreso }
    this.planos = [];                // piso, paredes y muebles que va reconociendo el celular (planos.js)
    this.cuenta = { piso: 0, pared: 0, mueble: 0 };
    this.zombis = [];
    this.jugador = { pos: null, dir: [0, 0, -1], vida: this.o.vida, fuera: false };
    this.inicio = null;
    this.oleada = 0;
    this.porSalir = 0;
    this.relojSalida = 0;
    this.relojOleada = 0;
    this.puntos = 0;
    this.bajas = 0;
    this.sigId = 1;
    this.t = 0;
  }

  get pisoY() { return this.puerta ? this.puerta.pos[1] : (this.reticula ? this.reticula.pos[1] : 0); }

  _fase(f) {
    if (this.fase === f) return;
    const antes = this.fase;
    this.fase = f;
    this.emitir('fase', { fase: f, antes });
  }

  // ------------------------------------------------------------ escaneo y colocación
  /** Planos que entrega el celular (leerPlano). Solo llegan en Chrome 147 o más nuevo; sin ellos todo sigue igual. */
  ponerPlanos(planos, camY) {
    const antes = this.cuenta, r = Pl.clasificar(planos, camY);
    this.planos = r.lista; this.cuenta = Pl.contar(r.lista);
    for (const k of ['piso', 'pared', 'mueble']) if (this.cuenta[k] > antes[k]) this.emitir('plano', { tipo: k, n: this.cuenta[k] });
  }
  /** Un punto del piso que queda debajo o dentro de un mueble no sirve para poner la Puerta ni una misión. */
  ocupado(pos) { return this.planos.some((p) => p.tipo === Pl.MUEBLE && Pl.dentro({ normal: [0, 1, 0], puntos: p.puntos }, pos)); }

  /** hit: { pos, normal } del hit-test desde el centro de la pantalla, o null. */
  actualizarReticula(hit, posCamara) {
    let valida = false;
    if (hit) {
      const arriba = hit.normal ? hit.normal[1] >= this.o.normalMinima : true;
      const bajo = !posCamara || hit.pos[1] <= this.o.pisoMaxY || posCamara[1] - hit.pos[1] >= this.o.alturaMinBajoCamara;
      valida = arriba && bajo;
    }
    this.reticula = hit ? { pos: hit.pos.slice(), normal: hit.normal ? hit.normal.slice() : [0, 1, 0], valida } : null;
    if (this.fase === 'escanear') {
      this.estable = valida ? this.estable + 1 : Math.max(0, this.estable - 2);
      if (this.estable >= this.o.framesPisoEstable) this._fase('colocar');
    }
    return valida;
  }

  /**
   * Toque en la fase "colocar": la primera vez pone la Puerta; después, hasta maxMisiones puntos de misión.
   * Devuelve lo colocado ({ id, clase, tipo?, pos }) para que la sesión le cree un anclaje, o null.
   */
  tocar() {
    if (this.fase !== 'colocar' || !this.reticula || !this.reticula.valida) return null;
    const pos = this.reticula.pos.slice();
    if (this.ocupado(pos)) { this.emitir('ocupado', { pos }); return null; }
    if (!this.puerta) {
      this.puerta = { id: this.sigId++, pos };
      this.emitir('colocado', { clase: 'puerta', id: this.puerta.id, pos });
      return { clase: 'puerta', id: this.puerta.id, pos };
    }
    if (this.misiones.length >= this.o.maxMisiones) return null;
    if (Math.abs(pos[1] - this.puerta.pos[1]) > 0.25) return null; // otro nivel (mesa, escalón)
    if (distPiso(pos, this.puerta.pos) < 0.5 || this.misiones.some((m) => distPiso(pos, m.pos) < 0.5)) {
      this.emitir('muyCerca', { pos });
      return null;
    }
    const tipo = TIPOS_MISION[this.misiones.length % TIPOS_MISION.length];
    const m = { id: this.sigId++, tipo, pos, hecha: false, progreso: 0 };
    this.misiones.push(m);
    this.emitir('colocado', { clase: 'mision', id: m.id, tipo, pos });
    return { clase: 'mision', id: m.id, tipo, pos };
  }

  /** Un anclaje movió su pose (el rastreo corrige la posición con el tiempo). */
  moverAncla(id, pos) {
    if (this.puerta && this.puerta.id === id) { this.puerta.pos = pos.slice(); return true; }
    const m = this.misiones.find((x) => x.id === id);
    if (m) { m.pos = pos.slice(); return true; }
    return false;
  }

  puedeEmpezar() { return this.fase === 'colocar' && !!this.puerta; }

  empezar() {
    if (!this.puedeEmpezar()) return false;
    if (!this.inicio && this.jugador.pos) this.inicio = this.jugador.pos.slice();
    this._fase('jugar');
    this._nuevaOleada();
    return true;
  }

  // ------------------------------------------------------------ juego
  _nuevaOleada() {
    this.oleada += 1;
    this.porSalir = Math.min(14, 2 + this.oleada * 2);
    this.relojSalida = 1.5;
    this.relojOleada = 0;
    this.emitir('oleada', { oleada: this.oleada, zombis: this.porSalir });
  }

  _crearZombi() {
    const lado = (this.rng() - 0.5) * 0.6;
    const p = this.puerta.pos;
    const ol = this.oleada;
    let vel = Math.min(0.9, 0.35 + 0.05 * ol + this.rng() * 0.15);
    const corredor = ol >= 3 && this.rng() < 0.2;
    if (corredor) vel = Math.min(1.6, vel * 1.8);
    const z = {
      id: this.sigId++,
      pos: [p[0] + lado, p[1], p[2] + (this.rng() - 0.5) * 0.3],
      yaw: 0,
      hp: this.o.vidaZombi + Math.floor((ol - 1) / 3),
      vel, corredor,
      escala: 0.92 + this.rng() * 0.16,
      estado: 'surgir', tEstado: 0, relojAtaque: 0.6,
      fase: this.rng() * Math.PI * 2, // fase del ciclo de caminar
      oculto: false, muerto: false,
    };
    if (this.jugador.pos) z.yaw = Math.atan2(this.jugador.pos[0] - z.pos[0], this.jugador.pos[2] - z.pos[2]);
    this.zombis.push(z);
    this.porSalir -= 1;
    this.emitir('surge', { id: z.id, pos: z.pos.slice() });
    return z;
  }

  /** viewer: { pos:[x,y,z], dir:[x,y,z] } (pose de la cámara en 'local-floor'). */
  actualizar(dt, viewer) {
    this.t += dt;
    if (viewer) {
      this.jugador.pos = viewer.pos.slice();
      this.jugador.dir = viewer.dir.slice();
      if (!this.inicio) this.inicio = viewer.pos.slice();
      const fuera = distPiso(viewer.pos, this.inicio) > this.o.radioSeguro;
      if (fuera !== this.jugador.fuera) {
        this.jugador.fuera = fuera;
        this.emitir(fuera ? 'fuera' : 'dentro', { distancia: distPiso(viewer.pos, this.inicio) });
      }
    }
    if (this.fase !== 'jugar' || this.jugador.fuera || !this.jugador.pos) return;

    // Salida de zombis por la Puerta.
    const vivos = this.zombis.filter((z) => z.estado !== 'morir').length;
    if (this.porSalir > 0) {
      this.relojSalida -= dt;
      if (this.relojSalida <= 0 && vivos < this.o.maxSimultaneos) {
        this._crearZombi();
        this.relojSalida = Math.max(0.8, 2.4 - 0.2 * this.oleada);
      }
    } else if (vivos === 0) {
      this.relojOleada += dt;
      if (this.relojOleada >= this.o.pausaEntreOleadas) this._nuevaOleada();
    }

    const objetivo = this.jugador.pos;
    for (const z of this.zombis) {
      z.tEstado += dt;
      if (z.estado === 'morir') {
        if (z.tEstado >= this.o.duracionMorir) z.muerto = true;
        continue;
      }
      if (z.estado === 'surgir') {
        if (z.tEstado >= this.o.duracionSurgir) { z.estado = 'caminar'; z.tEstado = 0; }
        continue;
      }
      const dx = objetivo[0] - z.pos[0], dz = objetivo[2] - z.pos[2];
      const d = Math.hypot(dx, dz);
      z.yaw = Math.atan2(dx, dz); // 0 = mirando hacia +Z
      if (d > this.o.distanciaAtaque) {
        if (z.estado !== 'caminar') { z.estado = 'caminar'; z.tEstado = 0; }
        const paso = Math.min(d - this.o.distanciaAtaque * 0.9, z.vel * dt);
        const r = Pl.rodear(this.planos, z.pos[0], z.pos[2], z.pos[0] + (dx / d) * paso, z.pos[2] + (dz / d) * paso, 0.25, z.lado || 0);
        z.pos[0] = r[0]; z.pos[2] = r[1]; z.lado = r[2]; // rodea los muebles que el celular reconoció
        z.fase += dt * z.vel * 5.5;
      } else {
        if (z.estado !== 'atacar') { z.estado = 'atacar'; z.tEstado = 0; }
        z.relojAtaque -= dt;
        if (z.relojAtaque <= 0) {
          z.relojAtaque = this.o.cadenciaAtaque;
          this.jugador.vida = Math.max(0, this.jugador.vida - this.o.danoZombi);
          this.emitir('dano', { cantidad: this.o.danoZombi, vida: this.jugador.vida, id: z.id });
          if (this.jugador.vida <= 0) { this._fase('fin'); this.emitir('fin', this.resumen()); return; }
        }
      }
      z.pos[1] = this.pisoY;
    }
    this._separar();
    this.zombis = this.zombis.filter((z) => !z.muerto);
    this._misiones(dt);
  }

  _separar() {
    const zs = this.zombis.filter((z) => z.estado !== 'morir');
    for (let i = 0; i < zs.length; i++) {
      for (let j = i + 1; j < zs.length; j++) {
        const a = zs[i], b = zs[j];
        const dx = b.pos[0] - a.pos[0], dz = b.pos[2] - a.pos[2];
        const d = Math.hypot(dx, dz);
        if (d > 0 && d < 0.45) {
          const emp = (0.45 - d) / 2;
          a.pos[0] -= (dx / d) * emp; a.pos[2] -= (dz / d) * emp;
          b.pos[0] += (dx / d) * emp; b.pos[2] += (dz / d) * emp;
        }
      }
    }
  }

  _misiones(dt) {
    for (const m of this.misiones) {
      if (m.hecha) continue;
      const cerca = distPiso(this.jugador.pos, m.pos) < this.o.radioMision;
      if (m.tipo === 'generador') {
        m.progreso = cerca ? m.progreso + dt : Math.max(0, m.progreso - dt * 0.5);
        if (m.progreso >= this.o.tiempoGenerador) this._cumplir(m, 300);
      } else if (cerca) {
        if (m.tipo === 'botiquin') this.jugador.vida = Math.min(this.o.vida, this.jugador.vida + 40);
        this._cumplir(m, 100);
      }
    }
  }

  _cumplir(m, pts) {
    m.hecha = true;
    this.puntos += pts;
    this.emitir('mision', { id: m.id, tipo: m.tipo, vida: this.jugador.vida, puntos: this.puntos });
  }

  /** Centro de cada esfera de impacto de un zombi (para disparo y oclusión). */
  esferas(z) {
    const k = z.escala;
    const subir = z.estado === 'surgir' ? -1.75 * k * (1 - Math.min(1, z.tEstado / this.o.duracionSurgir)) : 0;
    const fx = Math.sin(z.yaw), fz = Math.cos(z.yaw);
    const post = POSTURAS[z.estado === 'atacar' ? 'atacar' : (z.corredor ? 'corredor' : 'normal')];
    return ESFERAS.map((e) => {
      const [y, adelante] = post[e.parte] || [e.y, e.adelante];
      return { parte: e.parte, centro: [z.pos[0] + fx * adelante * k, z.pos[1] + y * k + subir, z.pos[2] + fz * adelante * k], r: e.r * k };
    });
  }

  /**
   * Disparo desde el centro de la pantalla. origen/dir: rayo de la cámara.
   * dano: daño por impacto al cuerpo (la cabeza multiplica). profundidadReal: metros de la escena real en el
   * centro de la pantalla (depth API), si la hay: si una pared o mueble está antes, la bala pega ahí.
   */
  disparar(origen, dir, { dano = 1, profundidadReal = 0 } = {}) {
    if (this.fase !== 'jugar' || this.jugador.fuera) return null;
    const d = normalizar(dir);
    if (!(profundidadReal > 0)) { const c = Pl.choque(this.planos, origen, d); if (c) profundidadReal = c.distancia; } // sin profundidad, los planos dicen dónde está la pared
    let mejor = null;
    for (const z of this.zombis) {
      if (z.estado === 'morir' || z.muerto) continue;
      for (const e of this.esferas(z)) {
        const t = rayoEsfera(origen, d, e.centro, e.r);
        if (t !== null && (!mejor || t < mejor.distancia)) mejor = { zombi: z, parte: e.parte, distancia: t };
      }
    }
    if (mejor && profundidadReal > 0 && profundidadReal + 0.12 < mejor.distancia) {
      return { impacto: false, pared: true, distancia: profundidadReal, punto: origen.map((o, i) => o + d[i] * profundidadReal) };
    }
    if (!mejor) {
      return { impacto: false, pared: profundidadReal > 0, distancia: profundidadReal || null,
        punto: profundidadReal > 0 ? origen.map((o, i) => o + d[i] * profundidadReal) : null };
    }
    const z = mejor.zombi;
    const cabeza = mejor.parte === 'cabeza';
    const quita = dano * (cabeza ? this.o.multCabeza : 1);
    z.hp -= quita;
    const punto = origen.map((o, i) => o + d[i] * mejor.distancia);
    const res = { impacto: true, pared: false, id: z.id, parte: mejor.parte, cabeza, distancia: mejor.distancia, punto, muerto: false };
    if (z.hp <= 0) {
      z.estado = 'morir'; z.tEstado = 0;
      const pts = cabeza ? 150 : 100;
      this.puntos += pts;
      this.bajas += 1;
      res.muerto = true;
      res.puntos = pts;
      this.emitir('baja', { id: z.id, cabeza, puntos: this.puntos, bajas: this.bajas });
    }
    return res;
  }

  /** Marca qué zombis tapa la escena real. fn(z) -> true si está tapado. */
  marcarOcultos(fn) {
    for (const z of this.zombis) z.oculto = !!fn(z);
  }

  resumen() {
    return { oleada: this.oleada, bajas: this.bajas, puntos: this.puntos, vida: this.jugador.vida, misiones: this.misiones.filter((m) => m.hecha).length };
  }
}
