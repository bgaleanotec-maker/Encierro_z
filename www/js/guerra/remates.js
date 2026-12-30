// Los remates de Guerra: cada arma y cada parte del cuerpo tumban al soldado de una manera distinta. Los pone vital.js
// después del golpe. Aquí está lo de cada uno (movimiento, ritmo, cámara, luz, sonido y vibración) y los efectos que
// comparten. El cuerpo lo mueve armas3d/coreografia.js; lo que le pasa a la armadura, armas3d/materiales.js.
// Sin sangre ni heridas: se rompe la armadura, se vuelve piedra o se va en brasas.
//
// s = segundos desde el golpe; q = segundos de la coreografía. ritmo = [[s, q]]: donde la línea es plana, el tiempo se para.
// cam = [[s, distancia, acercamiento, altura a la que mira, rodeo, cámara baja]].
import { capaAvatar } from '../avatares.js';
import * as Arte from '../destruccion/arte.js';
import { cam } from '../world.js';

const TAU = Math.PI * 2, CAB = [0, 1.66, -0.12], TOR = [0.02, 1.30, -0.15];
const lim = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), suave = (x) => { x = lim(x); return x * x * (3 - 2 * x); };
/** Una lista [[s, valor…]] leída en s; entre punto y punto, suave ('s') o pareja ('l'). */
export function leer(l, s, i, recto) { let n = 0; while (n < l.length - 2 && s >= l[n + 1][0]) n++; const a = l[n], b = l[Math.min(n + 1, l.length - 1)], k = b[0] > a[0] ? lim((s - a[0]) / (b[0] - a[0])) : 1; return a[i] + (b[i] - a[i]) * (recto ? k : suave(k)); }

export const REMATES = {
  // rifle ------------------------------------------------------------------------------------------------
  trompo: { hueso: 'cabeza', golpe: CAB, // el tiro lo hace girar como un trompo hasta que se va al piso
    K: { pasos: [[0, 'de'], [0.09, 'latigo', 'g'], [0.38, 'trompo', 's'], [1.02, 'trompo'], [1.36, 'costado', 's'], [1.62, 'abajo', 's'], [9, 'abajo']],
      raiz: [[0, 0, 0, 0, 0, 0], [0.09, 0, 0.04, 0.10, 0.35, 0, 'g'], [1.05, 0.12, 0.42, -0.10, 9.2, 0.08, 'g'], [1.52, 0.18, 0.40, -1.42, 10.4, 0.10, 'c'], [1.66, 0.18, 0.38, -1.50, 10.5, 0, 's', 0.05], [9, 0.18, 0.38, -1.50, 10.5, 0]],
      arma: { s: 0.16, v: [1.9, 2.0, -0.7], eje: [0.2, 1, 0.5], gira: 9 } },
    ritmo: [[0, 0], [0.12, 0.05], [0.45, 0.14], [0.70, 0.40], [1.30, 1.05], [1.75, 1.62], [2.1, 2.0]], corto: 1.78,
    cam: [[0, 1.85, 0.62, 1.60, 0, 0], [0.45, 1.95, 0.66, 1.58, 0, 0], [0.95, 3.2, 0.84, 1.02, 0.1, 0.05], [1.75, 3.0, 0.84, 0.42, 0.25, -0.05], [9, 2.8, 0.80, 0.36, 0.35, -0.05]],
    fx: [['chispas', 0, 1], ['viento', 0.25, 1.05], ['polvo', 1.52, 0.5, 0.1, 1.0], ['polvo', 1.0, 0.1, 0.3, 0.6]], son: [[0, 'casco'], [0.62, 'gira'], [1.64, 'cae']], vib: [40, 480, 20, 60, 20, 60, 20, 700, 90] },
  cerco: { hueso: 'pecho', golpe: TOR, siempre: 'brasas', // «Último cerco»: cae de rodillas y el cerco se cierra sobre él
    K: { pasos: [[0, 'de'], [0.09, 'doblado', 'g'], [0.50, 'doblado'], [0.92, 'rodillas', 'c'], [9, 'rodillas']],
      raiz: [[0, 0, 0, 0, 0, 0], [0.10, 0, 0.14, -0.05, 0.12, 0, 'g'], [0.50, 0.02, 0.34, 0.02, 0.10, 0.03, 's'], [0.92, 0.02, 0.36, 0.05, 0.05, 0.02, 'c', 0], [9, 0.02, 0.36, 0.02, 0.05, 0.04]],
      arma: { s: 0.42, v: [0.5, 0.2, -0.5], eje: [1, 0.2, 0.3], gira: 3 } },
    ritmo: [[0, 0], [0.12, 0.05], [0.50, 0.15], [0.85, 0.50], [1.30, 0.95], [1.9, 1.6]], corto: 1.70,
    cam: [[0, 2.1, 0.70, 1.22, 0, 0], [0.5, 2.1, 0.66, 1.22, 0, 0], [1.1, 3.0, 0.74, 0.80, -0.25, 0.10], [9, 2.8, 0.70, 0.75, -0.55, 0.14]],
    fx: [['chispas', 0, 1], ['polvo', 0.92, 0, 0.35, 0.7]], son: [[0, 'placa'], [1.26, 'rodillas']], vib: [60, 1140, 50] },
  // magnum -----------------------------------------------------------------------------------------------
  estatua: { hueso: 'cabeza', golpe: CAB, // se vuelve piedra desde el golpe y se desmorona
    K: { pasos: [[0, 'de'], [0.10, 'latigo', 'g'], [0.55, 'estrella', 's'], [9, 'estrella']], raiz: [[0, 0, 0, 0, 0, 0], [0.12, 0, 0.10, 0.06, 0.15, 0, 'g'], [0.55, 0, 0.20, 0.10, 0.18, 0.02, 's'], [9, 0, 0.20, 0.10, 0.18, 0.02]] },
    ritmo: [[0, 0], [0.12, 0.05], [0.40, 0.14], [0.85, 0.42], [1.0, 0.46], [9, 0.46]], corto: 1.90,
    piedra: [[0.08, 0], [0.50, 0.75], [0.94, 2.0]], grieta: [[0.98, 0], [1.16, 3.6]], calor: [[0, 0.9], [1.2, 0.7], [1.6, 0.0]], roto: 1.20, fuerza: 0.35,
    cam: [[0, 1.9, 0.62, 1.62, 0, 0], [0.4, 1.95, 0.64, 1.58, 0.05, 0], [1.0, 3.1, 0.76, 0.98, 0.45, 0.10], [9, 3.2, 0.78, 0.80, 0.55, 0.06]],
    fx: [['chispas', 0, 1.2], ['derrumbe', 1.20]], son: [[0, 'casco'], [0.15, 'piedra'], [1.02, 'grieta'], [1.24, 'derrumbe']], vib: [70, 900, 25, 180, 140] },
  campanazo: { hueso: 'pecho', golpe: TOR, // el golpe lo levanta y el tiempo se para a su alrededor
    K: { pasos: [[0, 'de'], [0.10, 'doblado', 'g'], [0.42, 'vuelo', 's'], [0.80, 'estrella', 's'], [1.10, 'rodillas', 'c'], [1.55, 'abajo', 'c'], [9, 'abajo']],
      raiz: [[0, 0, 0, 0, 0, 0], [0.12, 0, 0.18, -0.10, 0.1, 0, 'g'], [1.02, 0.03, 0.85, 0.06, 0.05, 0.03, 'l', 0.62], [1.18, 0.03, 0.88, 0.02, 0.05, 0.02, 's'], [1.52, 0.03, 0.72, -1.46, 0.1, 0, 'c'], [1.64, 0.03, 0.70, -1.50, 0.1, 0, 's', 0.03], [9, 0.03, 0.70, -1.50, 0.1, 0]],
      arma: { s: 0.20, v: [1.2, 2.4, 0.3], eje: [1, 0.5, 0.2], gira: 5 } },
    ritmo: [[0, 0], [0.10, 0.06], [0.30, 0.40], [1.05, 0.56], [1.30, 1.02], [1.72, 1.62], [2.1, 2]], corto: 1.80,
    grieta: [[0.05, 0], [0.55, 2.7]], calor: [[0, 1.4], [1.0, 1.0], [1.7, 0.12]],
    cam: [[0, 2.1, 0.72, 1.22, 0, 0], [0.22, 2.6, 0.80, 1.30, 0, 0.16], [1.05, 2.7, 0.80, 1.45, 1.45, 0.26], [1.7, 3.3, 0.86, 0.60, 1.65, 0], [9, 3.3, 0.86, 0.50, 1.75, -0.04]],
    fx: [['chispas', 0, 1.3], ['anillos', 0], ['polvo', 1.02, 0, 0.85, 0.8], ['polvo', 1.52, 0, 0.1, 1.1]], son: [[0, 'campana'], [1.30, 'rodillas'], [1.66, 'cae']], vib: [120, 1180, 50, 300, 100] },
  // escopeta ---------------------------------------------------------------------------------------------
  volantin: { hueso: 'cabeza', golpe: CAB, // vuelta entera hacia atrás
    K: { pasos: [[0, 'de'], [0.08, 'latigo', 'g'], [0.34, 'estrella', 's'], [0.78, 'vuelo', 's'], [1.02, 'abajo', 'c'], [9, 'abajo']],
      raiz: [[0, 0, 0, 0, 0, 0], [0.06, 0, 0.06, 0.18, 0, 0, 'g'], [0.98, 0.05, 1.45, 4.62, 0.10, 0.06, 'l', 0.80], [1.16, 0.05, 1.62, 4.72, 0.12, 0, 's', 0.10], [1.5, 0.05, 1.80, 4.71, 0.12, 0, 'g'], [9, 0.05, 1.80, 4.71, 0.12, 0]],
      arma: { s: 0.12, v: [-1.3, 3.4, 0.6], eje: [1, 0.3, 0], gira: 8 } },
    ritmo: [[0, 0], [0.10, 0.05], [0.36, 0.14], [0.62, 0.42], [1.05, 0.62], [1.35, 0.98], [1.75, 1.42], [2.1, 1.9]], corto: 1.80,
    cam: [[0, 1.95, 0.64, 1.60, 0.15, 0], [0.34, 2.1, 0.72, 1.55, 0.15, 0], [0.80, 3.6, 0.90, 1.20, 0.30, 0.10], [1.6, 3.2, 0.86, 0.42, 0.40, 0], [9, 2.9, 0.82, 0.34, 0.45, -0.04]],
    fx: [['chispas', 0, 1.6], ['humo', 0, 1], ['polvo', 0.98, 0, 1.5, 1.3], ['polvo', 1.16, 0, 1.9, 0.7]], son: [[0, 'casco'], [0.5, 'vuela'], [1.36, 'cae']], vib: [110, 1200, 120] },
  portazo: { hueso: 'pecho', golpe: TOR, // sale disparado de espaldas y se arrastra
    K: { pasos: [[0, 'de'], [0.07, 'doblado', 'g'], [0.26, 'vuelo', 's'], [0.62, 'vuelo'], [0.86, 'arriba', 'g'], [9, 'arriba']],
      raiz: [[0, 0, 0, 0, 0, 0], [0.05, 0, 0.14, -0.04, 0, 0, 'g'], [0.66, 0.05, 1.95, 1.10, 0.05, 0.10, 'l', 0.50], [0.80, 0.05, 2.25, 1.50, 0.08, 0.02, 'l', 0], [0.98, 0.05, 2.50, 1.50, 0.12, 0, 'l', 0.07], [1.55, 0.05, 2.95, 1.50, 0.30, 0, 'g'], [9, 0.05, 2.95, 1.50, 0.30, 0]],
      arma: { s: 0.10, v: [0.8, 1.8, 0.9], eje: [1, 0.2, 0.6], gira: 7 } },
    ritmo: [[0, 0], [0.10, 0.05], [0.32, 0.16], [0.85, 0.46], [1.05, 0.68], [1.75, 1.45], [2.1, 1.9]], corto: 1.80,
    cam: [[0, 2.1, 0.70, 1.22, 0.2, 0], [0.30, 2.5, 0.76, 1.15, 0.2, 0.05], [0.95, 3.3, 0.86, 0.78, 0.10, 0.10], [1.6, 3.0, 0.84, 0.36, 0.05, 0.04], [9, 2.7, 0.80, 0.30, 0.0, 0.02]],
    fx: [['chispas', 0, 1.8], ['humo', 0, 1.2], ['polvo', 0.70, 0, 2.0, 1.2], ['arrastre', 0.80, 2.2, 2.95]], son: [[0, 'placa'], [0.42, 'vuela'], [1.08, 'cae'], [1.16, 'arrastra']], vib: [130, 900, 110, 40, 40, 40, 30] },
  // pistola ----------------------------------------------------------------------------------------------
  punto: { hueso: 'cabeza', golpe: CAB, // un solo tiro limpio: se queda de pie un instante y se apaga
    K: { pasos: [[0, 'de'], [0.10, 'latigo', 'g'], [0.55, 'suelta', 's'], [1.05, 'rodillas', 'c'], [1.30, 'rodillas'], [1.72, 'abajo', 'c'], [9, 'abajo']],
      raiz: [[0, 0, 0, 0, 0, 0], [0.12, 0, 0.05, 0.06, 0, 0, 'g'], [0.55, 0, 0.12, 0.05, 0, 0.02, 's'], [1.05, 0, 0.14, 0.04, 0, 0.02, 'c'], [1.30, 0, 0.14, -0.06, 0, 0.03, 's'], [1.72, 0, -0.10, -1.48, 0.05, 0, 'c'], [1.84, 0, -0.12, -1.50, 0.05, 0, 's', 0.03], [9, 0, -0.12, -1.50, 0.05, 0]],
      arma: { s: 0.46, v: [0.4, 0.1, -0.2], eje: [1, 0, 0.3], gira: 2.5 } },
    ritmo: [[0, 0], [0.10, 0.05], [0.42, 0.14], [0.80, 0.62], [1.15, 1.06], [1.35, 1.28], [1.75, 1.82], [2.1, 2.1]], corto: 1.85,
    grieta: [[0, 0], [0.35, 0.34]], calor: [[0, 1.6], [0.7, 0.9], [1.5, 0.15]],
    cam: [[0, 1.75, 0.60, 1.66, 0.1, 0], [0.45, 1.8, 0.58, 1.62, 0.2, 0], [1.15, 2.9, 0.76, 0.85, 0.42, 0.10], [1.75, 3.2, 0.84, 0.38, 0.55, 0], [9, 3.0, 0.80, 0.32, 0.60, -0.03]],
    fx: [['chispas', 0, 0.6], ['polvo', 1.05, 0, 0.15, 0.6], ['polvo', 1.72, 0, -0.9, 1.0]], son: [[0, 'casco'], [0.05, 'silencio'], [1.14, 'rodillas'], [1.72, 'cae']], vib: [30, 1100, 40, 520, 90] },
  tres: { hueso: 'pecho', golpe: TOR, // tres tiros, cada uno le roba un paso
    K: { pasos: [[0, 'de'], [0.07, 'hombroD', 'g'], [0.24, 'hombroD'], [0.31, 'hombroI', 'g'], [0.48, 'hombroI'], [0.56, 'latigo', 'g'], [0.95, 'sentado', 's'], [1.02, 'sentado'], [1.34, 'arriba', 's'], [9, 'arriba']],
      raiz: [[0, 0, 0, 0, 0, 0], [0.09, 0.04, 0.16, 0.02, -0.16, 0, 'g'], [0.24, 0.04, 0.22, 0.02, -0.16, 0, 's'], [0.33, -0.03, 0.42, 0.04, 0.18, 0, 'g'], [0.48, -0.03, 0.48, 0.04, 0.16, 0, 's'], [0.60, 0, 0.74, 0.14, 0, 0, 'g'], [1.02, 0, 1.15, 0.55, 0, 0.03, 'c'], [1.34, 0, 1.30, 1.50, 0.04, 0, 's'], [1.46, 0, 1.32, 1.50, 0.04, 0, 's', 0.03], [9, 0, 1.32, 1.50, 0.04, 0]],
      arma: { s: 0.33, v: [0.9, 1.0, -0.2], eje: [0.4, 0.3, 1], gira: 5 } },
    ritmo: [[0, 0], [0.12, 0.05], [0.34, 0.24], [0.42, 0.30], [0.66, 0.48], [0.74, 0.55], [1.10, 0.78], [1.62, 1.34], [2.1, 1.8]], corto: 1.80, golpes: [[0.24, [0.10, 1.34, -0.14]], [0.48, [-0.09, 1.24, -0.15]]],
    cam: [[0, 2.1, 0.68, 1.25, 0.05, 0], [0.36, 2.2, 0.68, 1.25, 0.15, 0], [0.72, 2.3, 0.70, 1.22, -0.05, 0], [1.55, 3.0, 0.84, 0.42, 0.10, 0.05], [9, 2.8, 0.80, 0.32, 0.05, 0]],
    fx: [['chispas', 0, 0.8], ['polvo', 1.02, 0, 1.25, 0.6], ['polvo', 1.30, 0, 1.9, 0.9]], son: [[0, 'placa'], [0.34, 'placa'], [0.66, 'placa'], [1.60, 'cae']], vib: [40, 300, 40, 280, 60, 850, 90] },
  // brazo y pierna, con cualquier arma ---------------------------------------------------------------------
  manos: { hueso: 'brazoD', golpe: [0.26, 1.36, -0.05], parte: 'brazo', // el rifle le vuela de las manos
    K: { pasos: [[0, 'de'], [0.08, 'hombroD', 'g'], [0.40, 'suelta', 's'], [0.80, 'suelta'], [1.20, 'rodillas', 'c'], [9, 'rodillas']],
      raiz: [[0, 0, 0, 0, 0, 0], [0.10, 0.02, 0.16, 0.02, -0.35, 0, 'g'], [0.45, 0.02, 0.30, 0.04, -0.12, 0, 's'], [0.80, 0.02, 0.34, 0.04, -0.05, 0, 's'], [1.20, 0.02, 0.36, 0.03, 0, 0.02, 'c'], [9, 0.02, 0.36, 0, 0, 0.03]],
      arma: { s: 0.09, v: [0.35, 3.9, -0.30], eje: [1, 0.12, 0.25], gira: 9 } },
    ritmo: [[0, 0], [0.10, 0.06], [0.30, 0.16], [0.95, 0.50], [1.30, 0.95], [1.70, 1.50], [2.1, 2]], corto: 1.80,
    cam: [[0, 2.2, 0.70, 1.35, 0.1, 0], [0.30, 2.5, 0.76, 1.55, 0.1, 0.10], [0.95, 3.1, 0.92, 1.70, 0.20, 0.22], [1.6, 3.0, 0.80, 0.76, 0.35, 0.06], [9, 2.8, 0.76, 0.72, 0.45, 0.06]],
    fx: [['chispas', 0, 0.9], ['polvo', 1.18, 0, 0.35, 0.6]], son: [[0, 'metal'], [0.4, 'vuela'], [1.36, 'rodillas'], [1.62, 'rifle']], vib: [60, 1200, 40, 220, 30] },
  barrida: { hueso: 'piernaI', golpe: [-0.12, 0.62, -0.08], parte: 'pierna', // le quita el piso
    K: { pasos: [[0, 'de'], [0.10, 'doblado', 'g'], [0.34, 'vuelo', 's'], [0.70, 'costado', 's'], [0.98, 'abajo', 's'], [9, 'abajo']],
      raiz: [[0, 0, 0, 0, 0, 0], [0.08, 0, 0.02, -0.12, 0.1, 0.10, 'g'], [0.66, 0.30, 0.12, -1.32, 2.3, 0.42, 'l', 0.55], [0.84, 0.36, 0.15, -1.50, 2.6, 0, 's', 0.06], [1.2, 0.42, 0.18, -1.50, 2.7, 0, 'g'], [9, 0.42, 0.18, -1.50, 2.7, 0]],
      arma: { s: 0.22, v: [-0.9, 2.2, -1.2], eje: [0.3, 1, 0.2], gira: 7 } },
    ritmo: [[0, 0], [0.10, 0.06], [0.30, 0.18], [0.95, 0.46], [1.18, 0.68], [1.6, 1.15], [2.1, 1.7]], corto: 1.70,
    cam: [[0, 2.3, 0.72, 0.75, 0.1, 0], [0.30, 2.6, 0.78, 0.80, 0.1, 0.06], [0.95, 3.0, 0.86, 0.95, 0.35, 0.18], [1.5, 3.1, 0.88, 0.38, 0.20, 0], [9, 2.9, 0.84, 0.32, 0.15, -0.03]],
    fx: [['chispas', 0, 0.8], ['polvo', 0.04, 0, -0.1, 0.5], ['polvo', 0.68, 0.3, 0.1, 1.2]], son: [[0, 'metal'], [0.36, 'vuela'], [1.18, 'cae']], vib: [50, 1080, 110] },
  cielo: { hueso: 'pecho', golpe: [0, 0.2, -0.1], parte: 'granada', // la granada lo manda para arriba
    K: { pasos: [[0, 'de'], [0.10, 'doblado', 'g'], [0.40, 'estrella', 's'], [0.95, 'vuelo', 's'], [1.36, 'abajo', 's'], [9, 'abajo']],
      raiz: [[0, 0, 0, 0, 0, 0], [0.04, 0, 0.05, 0, 0, 0, 'g'], [1.32, 0.10, 0.95, 4.55, 1.2, 0.35, 'l', 2.05], [1.50, 0.12, 1.05, 4.71, 1.3, 0, 's', 0.10], [1.8, 0.12, 1.12, 4.71, 1.3, 0, 'g'], [9, 0.12, 1.12, 4.71, 1.3, 0]],
      arma: { s: 0.08, v: [1.7, 5.4, 0.5], eje: [1, 0.4, 0.3], gira: 9 } },
    ritmo: [[0, 0], [0.30, 0.34], [0.95, 0.72], [1.25, 1.10], [1.48, 1.34], [1.85, 1.75], [2.1, 2]], corto: 1.85,
    cam: [[0, 3.4, 0.86, 1.0, 0.1, 0.12], [0.30, 3.5, 0.92, 1.9, 0.15, 0.34], [0.95, 3.5, 0.92, 2.45, 0.5, 0.42], [1.5, 3.3, 0.90, 0.60, 0.50, 0.05], [9, 3.0, 0.86, 0.34, 0.45, 0]],
    fx: [['estallido', 0], ['polvo', 1.34, 0, 1.0, 1.5]], son: [[0, 'estalla'], [1.48, 'cae']], vib: [180, 1200, 130] },
};
/** El instante de la coreografía que toca en s; al acabarse el ritmo, el tiempo sigue normal. */
export function reloj(R, s) { const u = R.ritmo[R.ritmo.length - 1]; return s > u[0] ? u[1] + s - u[0] : leer(R.ritmo, s, 1, true); }
for (const id in REMATES) REMATES[id].id = id;
const TABLA = { rifle: ['trompo', 'cerco'], magnum: ['estatua', 'campanazo'], escopeta: ['volantin', 'portazo'], pistola: ['punto', 'tres'] };
/** Qué remate le toca. parte: 'cabeza' | 'torso' | 'brazo' | 'pierna' | 'granada'. */
export function cual(arma, parte) { if (parte === 'granada') return 'cielo'; if (parte === 'brazo') return 'manos'; if (parte === 'pierna') return 'barrida'; const f = TABLA[arma] || TABLA.rifle; return f[parte === 'cabeza' ? 0 : 1]; }

export const BRASAS = 1.42; // s: lo que suma cuando esa baja decide la partida: el cerco se cierra y se va en brasas
/** Cuánto dura desde el golpe. */
export const largo = (R, final) => R.corto + (final ? BRASAS : 0);
/** Los datos de este instante para la figura 3D. */
export function ponerFigura(o3, R, s, final, color) {
  const r = o3.rem && o3.rem.id === R.id ? o3.rem : (o3.rem = { id: R.id, K: R.K, hueso: R.hueso, golpe: R.golpe, luz: { sol: [0, 0, 0], c: [1, 1, 1], k: 1, amb: 0.3, alto: [0.5, 0.6, 0.8], bajo: [0.2, 0.15, 0.1], borde: 1, golpe: { p: null, k: 0 } } });
  r.q = reloj(R, s);
  r.golpe = R.golpe; if (R.golpes) for (const [q, p] of R.golpes) if (r.q >= q) r.golpe = p;
  r.grieta = R.grieta ? leer(R.grieta, s, 1) : 0.02 + 0.30 * suave(s / 0.18); r.calor = R.calor ? leer(R.calor, s, 1) : 1.5 * Math.exp(-s * 1.6);
  r.piedra = R.piedra ? leer(R.piedra, s, 1) : 0; r.roto = R.roto && s > R.roto ? s - R.roto : 0; r.fuerza = R.fuerza || 1;
  const b = final ? (s - R.corto - 0.38) / 0.95 : 0; r.brasa = r.roto ? 0 : Math.max(0, Math.min(1, b)); r.sombra = 0.62 * (r.roto ? Math.max(0, 1 - r.roto * 1.4) : 1 - suave(r.brasa * 1.3));
  r.orb = leer(R.cam, s, 4); r.pic = leer(R.cam, s, 5); r.eje = leer(R.cam, s, 3);
  const L = r.luz, a = 1 - suave(s / 0.5); // la luz: contraluz frío y fuerte, relleno cálido, y el golpe alumbra
  L.sol[0] = 0.75; L.sol[1] = 0.85; L.sol[2] = -0.35; L.c[0] = 1.0; L.c[1] = 0.90; L.c[2] = 0.76; L.k = 4.6; L.amb = 0.44; L.borde = 1.9; L.golpe.k = Math.min(4, 3.2 * Math.exp(-s * 5) + 1.4 * Math.sin(Math.PI * r.brasa) + (R.piedra && !r.roto ? 0.5 * a : 0));
  return r;
}
/** Por dónde va el cuerpo a los lados y al fondo, para que la cámara lo siga: [x, z]. */
export function sigue(R, s) { const q = reloj(R, s), l = R.K.raiz; return [leer(l, q, 1), leer(l, q, 2)]; }

// ---------------------------------------------------------------- efectos sobre el lienzo, puestos en su sitio
let sem = 7; const az = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
const en = (f, x, y, z) => (capaAvatar.escena ? capaAvatar.escena(f, x, y, z) : null);
function nube(c, p, r, a, n) { if (a <= 0.01 || r < 1) return; c.globalAlpha = a; if (Arte.listo()) { const w = r * 2; Arte.piezaEn(c, 'nube' + (n & 3), p.x - r, p.y - r, w, w); } else { const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, 'rgba(190,180,166,0.5)'); g.addColorStop(1, 'rgba(150,142,130,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.fill(); } }
const FX = {
  // chispas y esquirlas desde donde pegó
  chispas(c, f, q, k, R, s) {
    const g = capaAvatar.punto ? capaAvatar.punto(f, R.hueso, 0, 0.05, -0.1) : null; if (!g || s > 1.05) return; const u = g.s, G = (q2) => q2; sem = 41;
    if (!f.golpe0 || s < 0.05) f.golpe0 = { x: g.x, y: g.y, s: u }; const o = f.golpe0, es = u / o.s, X = g.x, Y = g.y;
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    const l = 1 - s / 0.16; if (l > 0) { const r = u * (0.30 + 0.5 * k * s / 0.16), d = c.createRadialGradient(X, Y, 0, X, Y, r); d.addColorStop(0, 'rgba(255,246,220,0.95)'); d.addColorStop(0.25, 'rgba(255,190,90,0.6)'); d.addColorStop(1, 'rgba(255,110,20,0)'); c.globalAlpha = l; c.fillStyle = d; c.fillRect(X - r, Y - r, r * 2, r * 2); }
    const n = Math.round(46 * k), t = s * 0.62;
    for (let i = 0; i < n; i++) { const a = (az() - 0.5) * 2.5 + (az() < 0.2 ? Math.PI : 0), v = 0.8 + 3.6 * az() * k, vy0 = Math.sin(a) * v - 0.4, d = (1 - Math.exp(-t * 2.4)) / 2.4, vida = 0.5 + 0.7 * az(), al = lim((vida - t) * 3) * lim((1.0 - s) * 3); if (al <= 0) { az(); continue; } const x = X + Math.cos(a) * v * d * u, y = Y + (vy0 * d + 2.6 * t * t) * u, fr = Math.exp(-t * 2.4), lx = Math.cos(a) * v * fr * 0.05 * u, ly = (vy0 * fr + 5.2 * t) * 0.05 * u; c.globalAlpha = al; c.strokeStyle = az() < 0.35 ? '#fff0c8' : '#ffb050'; c.lineWidth = Math.max(1, u * 0.006 * es); c.beginPath(); c.moveTo(x, y); c.lineTo(x - lx, y - ly); c.stroke(); }
    c.globalCompositeOperation = 'source-over'; sem = 97;
    for (let i = 0; i < 26 * k; i++) { // pedazos de placa
      const a = (az() - 0.5) * 2.2, v = 0.5 + 2.4 * az(), t2 = s * 0.55, x = X + Math.cos(a) * v * t2 * u, y = Y + ((Math.sin(a) * v - 0.7) * t2 + 3.4 * t2 * t2) * u, l2 = u * (0.010 + 0.040 * az() ** 3), gi = az() * TAU + (az() - 0.5) * 16 * t2, al = lim((1.25 - s) * 2.5), m = 3 + (az() * 3 | 0), cara = Math.abs(Math.cos(gi * 1.3 + i)) * 0.8 + 0.2; const cg = Math.cos(gi), sg = Math.sin(gi); c.beginPath();
      for (let j = 0; j < m; j++) { const b = (j + az() * 0.7) / m * TAU, r = l2 * (0.6 + az() * 0.6), px = Math.cos(b) * r, py = Math.sin(b) * r * cara; j ? c.lineTo(x + px * cg - py * sg, y + px * sg + py * cg) : c.moveTo(x + px * cg - py * sg, y + px * sg + py * cg); }
      c.closePath(); c.globalAlpha = al; const b = 26 + 70 * cara * az() | 0; c.fillStyle = `rgb(${b},${b + 5},${b + 8})`; c.fill(); if (s < 0.5) { c.strokeStyle = `rgba(255,170,80,${0.8 * (1 - s / 0.5)})`; c.lineWidth = 1; c.stroke(); }
    }
  },
  humo(c, f, q, k, R, s) { const g = capaAvatar.punto && capaAvatar.punto(f, R.hueso, 0, 0.05, -0.15); if (!g || s > 1.4) return; for (let i = 0; i < 5; i++) { const t = s * 0.9, a = i * 1.26; nube(c, { x: g.x + Math.cos(a) * g.s * 0.35 * t * k - g.s * 0.25 * t, y: g.y + Math.sin(a) * g.s * 0.28 * t * k - g.s * 0.12 * t }, g.s * (0.16 + 0.42 * t) * k, 0.30 * lim(1.3 - s) * lim((s - 0.06) / 0.25), i); } },
  // polvo del piso cuando cae: q0 = cuándo, (x, z) dónde, k cuánto
  polvo(c, f, q, q0, x, z, k) { const t = q - q0; if (t <= 0 || t > 1.7) return; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.4, v = (0.25 + 0.55 * ((i * 0.618) % 1)) * k, d = 0.18 * k + v * (1 - Math.exp(-t * 3)), p = en(f, x + Math.cos(a) * d, 0.05 + 0.16 * k * (1 - Math.exp(-t * 2)) * (0.5 + (i * 0.38) % 1), z + Math.sin(a) * d); if (p) nube(c, p, p.s * (0.10 + 0.26 * k * (1 - Math.exp(-t * 2.6))), 0.55 * (1 - t / 1.7) ** 1.6 * lim(t / 0.06), i); } },
  arrastre(c, f, q, q0, z0, z1) { const t = q - q0; if (t <= 0) return; for (let i = 0; i < 9; i++) { const e = i / 8, ti = t - e * 0.5; if (ti <= 0 || ti > 1.6) continue; const p = en(f, 0.12 * Math.sin(i * 2.4), 0.06 + 0.12 * ti, z0 + (z1 - z0) * e); if (p) nube(c, p, p.s * (0.10 + 0.26 * lim(ti)), 0.45 * (1 - ti / 1.6), i); } },
  viento(c, f, q, a, b) { const k = lim((q - a) / 0.2) * lim((b - q) / 0.3); if (k <= 0) return; c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const y = 0.45 + i * 0.19, r = 0.50 + 0.12 * Math.sin(i * 2), g = q * 9 + i * 1.9; c.beginPath(); let hay = false; for (let j = 0; j <= 9; j++) { const w = g - j * 0.16, p = en(f, Math.sin(w) * r, y, 0.25 - Math.cos(w) * r); if (!p) return; hay ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); hay = true; } c.globalAlpha = 0.20 * k; c.strokeStyle = '#efe6d4'; c.lineWidth = 1.2 + (i % 3) * 0.8; c.stroke(); } },
  // campanazo: ondas que salen del pecho mientras el tiempo está quieto
  anillos(c, f, q, x, R, s) { for (let i = 0; i < 4; i++) { const t = s - 0.04 - i * 0.24; if (t <= 0 || t > 1.0) continue; const g = capaAvatar.punto && capaAvatar.punto(f, 'pecho', 0, 0.08, 0); if (!g) return; const r = g.s * (0.15 + 1.5 * (1 - Math.exp(-t * 2.4))), a = (1 - t) ** 1.5; for (const [w, o, col] of [[9, 0.14, '#ffcf8a'], [2, 0.55, '#fff2d8']]) { c.globalAlpha = a * o; c.lineWidth = w * (1 - t * 0.6); c.strokeStyle = col; c.beginPath(); c.ellipse(g.x, g.y, r, r * 0.86, 0, 0, TAU); c.stroke(); } } },
  derrumbe(c, f, q, s0, R, s) { const t = s - s0; if (t <= 0 || t > 2.6) return; for (let i = 0; i < 16; i++) { const a = i * 2.4, r = (0.15 + 0.75 * ((i * 0.618) % 1)) * (1 - Math.exp(-t * 2.4)), p = en(f, Math.cos(a) * r, 0.10 + (0.9 * ((i * 0.37) % 1)) * (1 - Math.exp(-t * 1.1)) * 0.8, 0.2 + Math.sin(a) * r); if (p) nube(c, p, p.s * (0.16 + 0.42 * (1 - Math.exp(-t * 1.8))), 0.26 * lim((t - 0.12) / 0.4) * (1 - t / 2.6), i); } },
  estallido(c, f, q, x, R, s) {
    const p = en(f, 0, 0.28, -0.25); if (!p) return; const t = s * 1.05;
    if (Arte.listo()) for (let i = 0; i < 9; i++) { // muchas bolas chicas, cada una a su tiempo: de cerca no se ve borrosa
      const a = i * 2.4, r = 0.62 * Math.sqrt(i / 9) * (0.3 + 0.7 * (1 - Math.exp(-t * 6))), ti = t * (1.05 - 0.05 * (i % 4)) - 0.012 * i, n = Math.min(15, ti / 1.0 * 16 | 0), o = lim((1.05 - ti) * 3); if (ti <= 0 || o <= 0) continue;
      const e = en(f, Math.cos(a) * r * 1.2, 0.22 + 0.55 * ((i * 0.618) % 1) + 0.5 * t, -0.2 + Math.sin(a) * r); if (!e) continue; const w = e.s * (0.55 + 0.55 * (1 - Math.exp(-ti * 5))) * (1.1 - 0.05 * i); c.globalAlpha = o * 0.92; c.save(); c.translate(e.x, e.y); c.rotate(a); c.scale(i & 1 ? -1 : 1, 1); Arte.piezaEn(c, 'fuego' + n, -w / 2, -w / 2, w, w); c.restore();
    }
    const l = 1 - s / 0.22; if (l > 0) { const r = p.s * 2.4, d = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); d.addColorStop(0, 'rgba(255,236,190,0.9)'); d.addColorStop(0.3, 'rgba(255,170,70,0.45)'); d.addColorStop(1, 'rgba(255,110,20,0)'); c.globalCompositeOperation = 'lighter'; c.globalAlpha = l; c.fillStyle = d; c.fillRect(p.x - r, p.y - r, r * 2, r * 2); c.globalCompositeOperation = 'source-over'; }
    sem = 53; for (let i = 0; i < 40; i++) { const a = az() * TAU, v = 0.7 + 2.6 * az(), vy = 2 + 4.5 * az(), t2 = s * 0.8, y = 0.1 + vy * t2 - 4.9 * t2 * t2, b = az(); if (y < 0) continue; const e = en(f, Math.cos(a) * v * t2, y, Math.sin(a) * v * t2); if (!e) continue; c.globalAlpha = 0.95; const w = e.s * (0.02 + 0.075 * b * b); if (b < 0.3 || !Arte.listo()) { c.fillStyle = s < 0.7 ? '#ffb050' : '#3a332c'; c.fillRect(e.x - w * 0.2, e.y - w * 0.2, w * 0.4, w * 0.4); } else { c.save(); c.translate(e.x, e.y); c.rotate(a + t2 * 9 * (b - 0.5)); Arte.pieza(c, 'piedra' + (i % 6), w * 1.5, w * 1.5); c.restore(); } }
    FX.polvo(c, f, s, 0.02, 0, -0.1, 1.9);
  },
};
/** Todo lo que va encima del cuerpo. */
export function efectos(c, f, R, s, q0) {
  const q = q0 !== undefined ? q0 : f.o3.rem ? f.o3.rem.q : 0; c.save();
  for (const [n, a, b, d, e] of R.fx) { c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; if (n === 'chispas' || n === 'humo') { FX[n](c, f, q, b, R, s); if (n === 'chispas' && R.golpes) R.golpes.forEach((g) => { const s2 = s - alReves(R.ritmo, g[0]); if (s2 > 0) FX.chispas(c, f, q, b, R, s2); }); } else if (n === 'anillos' || n === 'derrumbe' || n === 'estallido') FX[n](c, f, q, a, R, s); else FX[n](c, f, q, a, b, d, e); }
  c.restore();
}
/** En qué segundo de reloj pasa el instante q. */
export function alReves(l, q) { for (let i = 1; i < l.length; i++) if (l[i][1] >= q) { const a = l[i - 1], b = l[i]; return b[1] > a[1] ? a[0] + (b[0] - a[0]) * (q - a[1]) / (b[1] - a[1]) : a[0]; } return 99; }

/** Las brasas que suben mientras la armadura se deshace. k: 0 a 1. */
export function brasas(c, f, k, color) {
  if (k <= 0) return; const H = [['pecho', 0.25], ['pelvis', 0.2], ['cabeza', 0.14], ['musloD', 0.12], ['musloI', 0.12], ['piernaD', 0.1], ['piernaI', 0.1], ['antebrazoD', 0.1], ['antebrazoI', 0.1]], P = H.map(([h]) => capaAvatar.punto && capaAvatar.punto(f, h, 0, 0, 0)); if (!P[0]) return;
  c.save(); c.globalCompositeOperation = 'lighter'; sem = 211;
  for (let i = 0; i < 170; i++) { const j = i % H.length, p = P[j], sale = az() * 0.75, b = az(), a = az() * TAU, v = az(), t = (k * 1.25 - sale) / 0.5; if (!p || t <= 0 || t >= 1) continue; const u = p.s, x = p.x + Math.cos(a) * H[j][1] * u * 1.1 + Math.sin(t * 5 + i) * 0.10 * u * t + (v - 0.4) * 0.35 * u * t, y = p.y + Math.sin(a) * H[j][1] * u - (0.35 + 1.1 * v) * u * t, r = u * (0.004 + 0.009 * b * b) * (1 - 0.5 * t) + 0.6, al = Math.min(1, t * 6) * (1 - t) ** 0.7; c.globalAlpha = al * 0.28; c.fillStyle = '#ff7a1e'; c.beginPath(); c.arc(x, y, r * 3.2, 0, TAU); c.fill(); c.globalAlpha = al; c.fillStyle = b > 0.82 ? color : b > 0.4 ? '#ffd08a' : '#ff9a3a'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  c.restore();
}
/** Luz en el piso y piedritas, para que se sienta un sitio y se vea cuánto se movió. */
export function piso(c, f) {
  const p = en(f, 0, 0, 0.4); if (!p) return; const a = en(f, 1.5, 0, 0.4), b = en(f, 0, 0, 1.9), d = en(f, -1.5, 0, 0.4), e = en(f, 0, 0, -1.1); if (!a || !b || !d || !e) return;
  const rx = Math.max(Math.abs(a.x - d.x), Math.abs(b.x - e.x)) * 0.62, ry = Math.max(2, Math.max(Math.abs(a.y - d.y), Math.abs(b.y - e.y)) * 0.62); c.save(); c.translate(p.x, p.y); c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, 'rgba(176,144,104,0.46)'); g.addColorStop(0.55, 'rgba(110,92,70,0.24)'); g.addColorStop(1, 'rgba(40,34,28,0)'); c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore();
  sem = 19; for (let i = 0; i < 60; i++) { const q = en(f, (az() - 0.5) * 5, 0, (az() - 0.4) * 6), w = az(); if (!q || q.x < -9 || q.x > cam.W + 9) continue; const r = q.s * (0.006 + 0.018 * w * w); c.globalAlpha = 0.5; c.fillStyle = '#0d0b09'; c.fillRect(q.x - r, q.y - r * 0.3, r * 2.2, r * 0.9); c.globalAlpha = 0.45; c.fillStyle = '#8b7a66'; c.fillRect(q.x - r, q.y - r * 0.7, r * 1.6, r * 0.6); } c.globalAlpha = 1;
}
