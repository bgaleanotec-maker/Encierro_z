// Guerra en el mismo cuarto: cálculos puros (sin DOM ni red), para el juego y las pruebas.
// Marco compartido (lo fija "Sincronizar"): origen = la marca en el piso donde se pararon todos,
// +z = la pared a la que miraban, +x = a la derecha, y = altura sobre el piso (m), rumbo 0 = hacia la pared.
// Rumbo (yaw) en radianes, positivo hacia +x (igual que el resto del juego: atan2(dx, dz)).
const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
export const wrap = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

// ------------------------------------------------------------ tolerancias
export const TOL_MIN = 3 * D2R;
export const TOL_MAX = 15 * D2R;
/** Error de posición (m) que reporta cada celular según cómo sabe dónde está. */
export const ERROR_POS = {
  giro: 0.35, // cámara + giroscopio: sin posición; el jugador está "más o menos" en su lugar y esquiva un poco
  ar: 0.3,    // WebXR: deriva de ~cm, pero sincronizar "en la misma marca, mirando la misma pared" agrega
              // ~0,2–0,3 m (hombro con hombro) y 3–5° de rumbo (a 2 m de la marca, ~0,15 m más)
};
/** Deriva del giroscopio en rumbo: ~1,5° por minuto desde la última sincronización (estimado), tope 6°. */
export const DERIVA_GRADOS_MIN = 1.5;
export function derivaRumbo(fuente, segundosDesdeSinc) {
  if (fuente !== 'giro') return 0;
  return Math.min(6, DERIVA_GRADOS_MIN * Math.max(0, segundosDesdeSinc) / 60) * D2R;
}
/** Error combinado de dos posiciones estimadas (independientes). */
export function errorCombinado(eA, eB) { return Math.hypot(eA || 0, eB || 0); }
/**
 * Tolerancia horizontal del cono (rad): atan(error / d) + deriva, entre 3° y 15°.
 * A 3 m con 0,5 m de error: ~9,5°; a 1 m: 15° (tope); a 10 m: 3° (piso).
 */
export function tolerancia(d, error, deriva) {
  const t = Math.atan((error == null ? 0.5 : error) / Math.max(0.3, d)) + (deriva || 0);
  return Math.max(TOL_MIN, Math.min(TOL_MAX, t));
}

// ------------------------------------------------------------ cuerpo (alturas sobre el piso, m)
export const CUERPO = { pies: 0.1, cadera: 0.85, hombros: 1.45, coronilla: 1.85, pecho: 1.25 };
const MARGEN_V = 0.12; // m: el celular delante de la cara, postura, salto

/**
 * ¿El disparo da? Decide quien dispara (y repite el que recibe, con su propia pose).
 * desde: { x, z, h (altura del celular), a (rumbo en el marco compartido), p (inclinación, + arriba) }
 * blanco: { x, z } (posición estimada del otro jugador)
 * o: { error (m, combinado), deriva (rad) }
 * Devuelve { golpe, zona: 'cabeza'|'cuerpo'|'pierna'|'', d, ang (rad, horizontal), tol (rad), alto (m donde cruza el rayo) }.
 */
export function evaluarDisparo(desde, blanco, o) {
  const dx = blanco.x - desde.x, dz = blanco.z - desde.z;
  const d = Math.hypot(dx, dz);
  const r = { golpe: false, zona: '', d, ang: Math.PI, tol: 0, alto: 0 };
  if (!(d > 0.4) || !isFinite(d)) return r; // demasiado cerca: no se cuenta (seguridad)
  const rumbo = Math.atan2(dx, dz);
  r.ang = Math.abs(wrap(desde.a - rumbo));
  r.tol = tolerancia(d, o && o.error, o && o.deriva);
  if (r.ang > r.tol || Math.cos(r.ang) <= 0) return r;
  // altura a la que el rayo cruza el plano del otro jugador
  const p = Math.max(-1.4, Math.min(1.4, desde.p));
  const alcance = d / Math.cos(r.ang);
  r.alto = (desde.h == null ? 1.35 : desde.h) + Math.tan(p) * alcance;
  // margen vertical: error fijo + la parte vertical del error angular (la inclinación viene de la gravedad: es buena)
  const m = MARGEN_V + d * Math.tan(0.6 * D2R);
  if (r.alto > CUERPO.coronilla + m || r.alto < CUERPO.pies - m) return r;
  r.golpe = true;
  r.zona = r.alto >= CUERPO.hombros ? 'cabeza' : r.alto >= CUERPO.cadera ? 'cuerpo' : 'pierna';
  return r;
}

/** Ángulo 3D (rad) entre el rayo de la mira y el pecho del otro (para mostrar / depurar). */
export function anguloAlPecho(desde, blanco) {
  const dx = blanco.x - desde.x, dz = blanco.z - desde.z, dy = CUERPO.pecho - (desde.h == null ? 1.35 : desde.h);
  const n = Math.hypot(dx, dy, dz) || 1;
  const cp = Math.cos(desde.p);
  const fx = Math.sin(desde.a) * cp, fy = Math.sin(desde.p), fz = Math.cos(desde.a) * cp;
  return Math.acos(Math.max(-1, Math.min(1, (fx * dx + fy * dy + fz * dz) / n)));
}

/**
 * Confirmación en el celular del herido: ¿alguna de mis poses recientes es coherente con el disparo?
 * historial: [{ t (ms locales), x, z }]; rayo: lo que mandó quien disparó (x, z, h, a, p, tol en rad).
 * holgura (m): lo que pudo moverse entre poses. Devuelve la zona confirmada o ''.
 */
export function confirmarImpacto(historial, rayo, ahora, ventanaMs, holgura) {
  const desde = { x: rayo.x, z: rayo.z, h: rayo.h, a: rayo.a, p: rayo.p };
  const v = ventanaMs || 700;
  let mejor = null;
  for (const s of historial) {
    if (ahora - s.t > v) continue;
    const dd = Math.hypot(s.x - desde.x, s.z - desde.z);
    // la tolerancia de quien disparó, ampliada por lo que pude moverme
    const extra = Math.atan((holgura == null ? 0.15 : holgura) / Math.max(0.3, dd));
    const r = evaluarDisparo(desde, s, { error: 0 });
    if (r.d > 0.4 && r.ang <= Math.min(TOL_MAX + extra, (rayo.tol || TOL_MAX) + extra) && verticalOk(desde, r)) {
      if (!mejor || r.ang < mejor.ang) mejor = r;
    }
  }
  if (!mejor) return '';
  return mejor.alto >= CUERPO.hombros ? 'cabeza' : mejor.alto >= CUERPO.cadera ? 'cuerpo' : 'pierna';
}
function verticalOk(desde, r) {
  const alcance = r.d / Math.max(0.2, Math.cos(r.ang));
  const alto = (desde.h == null ? 1.35 : desde.h) + Math.tan(Math.max(-1.4, Math.min(1.4, desde.p))) * alcance;
  r.alto = alto;
  const m = MARGEN_V + r.d * Math.tan(0.6 * D2R);
  return alto <= CUERPO.coronilla + m && alto >= CUERPO.pies - m;
}

// ------------------------------------------------------------ lugares (modo giroscopio)
/**
 * Lugar de cada jugador alrededor de la marca, en un círculo de radio `radio` (m).
 * Todos contra todos: repartidos en el círculo. Equipos: cada equipo de un lado (z- / z+).
 * ids en orden de llegada; equipos: { id: 0|1 }. Devuelve { id: [x, z] } (redondeado a cm).
 */
export function lugares(ids, radio, equipos) {
  const r = {};
  const R = Math.max(0.8, Math.min(5, +radio || 2));
  const n = ids.length;
  if (equipos) {
    const lados = [[], []];
    ids.forEach((id) => lados[(equipos[id] | 0) ? 1 : 0].push(id));
    lados.forEach((lista, eq) => {
      const z = eq ? R : -R;
      lista.forEach((id, j) => {
        const x = (j - (lista.length - 1) / 2) * Math.min(1.4, (2 * R) / Math.max(1, lista.length));
        r[id] = [c2(x), c2(z)];
      });
    });
    return r;
  }
  ids.forEach((id, i) => {
    // el primero queda de espaldas a la pared (mirando hacia ella), los demás en el círculo
    const ang = Math.PI + (i / n) * TAU;
    r[id] = [c2(Math.sin(ang) * R), c2(Math.cos(ang) * R)];
  });
  return r;
}
const c2 = (x) => Math.round(x * 100) / 100;

/** Pasos (≈0,7 m) y rumbo (rad, marco compartido) desde (x0, z0) hasta (x1, z1). */
export function camino(x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0);
  return { d, pasos: Math.max(0, Math.round(d / 0.7)), rumbo: Math.atan2(x1 - x0, z1 - z0) };
}

// ------------------------------------------------------------ marco compartido
/**
 * Sincronización con giroscopio: en el toque, el rumbo del celular apunta a la pared => rumbo 0.
 * Devuelve el desfase que se suma al rumbo del celular para pasarlo al marco compartido.
 */
export function desfaseGiro(rumboCelular) { return wrap(-rumboCelular); }
/**
 * Sincronización con WebXR (local-floor): posición y rumbo del celular en la marca => origen del marco.
 * Devuelve una función que pasa (x, z, rumbo) de local-floor al marco compartido.
 */
export function marcoXR(x0, z0, rumbo0) {
  const c = Math.cos(-rumbo0), s = Math.sin(-rumbo0);
  return (x, z, rumbo) => {
    const dx = x - x0, dz = z - z0;
    return { x: dx * c + dz * s, z: dz * c - dx * s, a: wrap(rumbo - rumbo0) };
  };
}
/** Rumbo e inclinación de una pose WebXR (cuaternión), con la convención del juego (mirar a -Z de la vista). */
export function rumboDeCuaternion(q) {
  const { x, y, z, w } = q;
  // frente = R · (0, 0, -1)
  const fx = -(2 * (x * z + w * y));
  const fy = -(2 * (y * z - w * x));
  const fz = -(1 - 2 * (x * x + y * y));
  // WebXR: -Z adelante; el juego usa +z adelante y rumbo positivo hacia +x
  return { a: Math.atan2(fx, -fz), p: Math.asin(Math.max(-1, Math.min(1, fy))) };
}

// ------------------------------------------------------------ correr (seguridad)
/**
 * Detector simple de "está corriendo": picos de aceleración (sin gravedad) por encima de `umbral` m/s²
 * varias veces en 1,2 s. muestras: [{ t (ms), a (m/s²) }]. Caminar da ~2–4 m/s²; trotar, >6.
 */
export function corriendo(muestras, ahora, umbral) {
  const u = umbral || 6.5;
  let picos = 0, prev = 0;
  for (const s of muestras) {
    if (ahora - s.t > 1200) continue;
    if (s.a > u && prev <= u) picos++;
    prev = s.a;
  }
  return picos >= 3;
}
