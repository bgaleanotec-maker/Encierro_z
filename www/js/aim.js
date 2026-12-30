// Puntería: giroscopio (deviceorientation) + desplazamiento por arrastre.
// Celulares sin giroscopio: si no llega deviceorientation, se usa deviceorientationabsolute (acelerómetro +
// brújula), con un filtro más fuerte porque la brújula tiembla. Si tampoco hay brújula, se apunta con el dedo.
const D2R = Math.PI / 180;
const TAU = Math.PI * 2;

export function wrap(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

export const aim = {
  yaw: 0, pitch: 0,
  roll: 0,            // giro de la pantalla respecto a la gravedad (rad); 0 = celular derecho
  giro: false,        // el celular sabe hacia dónde se gira (giroscopio o brújula)
  listo: false,       // ya se decidió si hay giroscopio o no
  dragYaw: 0, dragPitch: 0,
  fino: 0,            // 0 de la cadera, 1 apuntando con la mira del arma (lo pone game.js)
  deltaYaw: 0, deltaPitch: 0, // velocidad de giro, en rad por 1/60 s (para balanceo del arma)
};

let tY = 0, tP = 0, sY = 0, sP = 0, tiene = false, inicio = 0, escuchando = false;
let fuente = '', fuenteT = -1e9, tembloroso = false; // 'relativa' | 'absoluta': de dónde vienen los ángulos
let tR = 0, sR = 0, angPrev = null, gx = 0, gyz = 1;

// Giro de la pantalla respecto a la gravedad: ángulo, en el plano de la pantalla,
// del "arriba" del mundo. Se usa para que el mundo dibujado no se incline cuando
// el celular sí lo hace (la imagen de la cámara rota con él).
function calcularGiro() {
  const ang = anguloPantalla();
  let uz, rz;
  if (ang === 90) { uz = gx; rz = -gyz; }
  else if (ang === 180) { uz = -gyz; rz = -gx; }
  else if (ang === 270) { uz = -gx; rz = gyz; }
  else { uz = gyz; rz = gx; }
  // Mirando casi al techo o al piso el giro no está definido: se conserva el último.
  if (Math.hypot(uz, rz) > 0.25) tR = Math.atan2(rz, uz);
  if (angPrev !== ang) { sR = tR; angPrev = ang; } // la pantalla rotó: sin animar 90°
}

// Ángulo con que el sistema giró el contenido de la pantalla: 0, 90, 180 o 270.
export function anguloPantalla() {
  let a = 0;
  try {
    if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number') a = screen.orientation.angle;
    else if (typeof window.orientation === 'number') a = window.orientation;
  } catch (e) { /* nada */ }
  a = ((Math.round(a / 90) * 90) % 360 + 360) % 360;
  return a;
}

function num(v) { return typeof v === 'number' && isFinite(v); }
function onAbsoluta(e) {
  // solo si la normal no está llegando: mezclar las dos haría saltar la mira
  if (fuente === 'relativa' && performance.now() - fuenteT < 1500) return;
  if (!fuente && performance.now() - inicio < 1000) return; // primero se le da tiempo a la normal
  leer(e, 'absoluta');
}
function onOri(e) { leer(e, 'relativa'); }
function leer(e, de) {
  if (!num(e.beta) || !num(e.gamma)) return; // sin sensor el navegador manda un evento con todo en null
  if (fuente === 'absoluta' && de === 'relativa' && !num(e.alpha)) return;
  const a = (e.alpha || 0) * D2R, b = (e.beta || 0) * D2R, g = (e.gamma || 0) * D2R;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  // Dirección de la cámara trasera = -(tercera columna de Rz(a)Rx(b)Ry(g)), marco tierra (x=este, y=norte, z=arriba)
  const fx = -(ca * sg + sa * sb * cg);
  const fy = -(sa * sg - ca * sb * cg);
  const fz = -(cb * cg);
  // La dirección de la cámara trasera no depende de cómo esté girada la pantalla:
  // yaw y pitch no saltan al pasar de vertical a horizontal.
  // Mirando casi derecho al piso o al techo la dirección no está definida (daría media vuelta de golpe), y sin
  // alpha (solo acelerómetro) no se sabe hacia dónde se gira: en los dos casos se conserva la que había.
  const conRumbo = num(e.alpha);
  let yaw = conRumbo ? Math.atan2(fx, fy) : 0;
  if (conRumbo && tiene && fuente === de && fx * fx + fy * fy < 0.03) yaw = tY;
  const pitch = Math.asin(Math.max(-1, Math.min(1, fz)));
  // Componente vertical (tierra) de los ejes x e y del aparato.
  gx = -cb * sg; gyz = sb;
  calcularGiro();
  if (fuente !== de) {
    // Si el sensor llega tarde (permiso dado con la partida empezada) o cambia, la mira sigue donde estaba.
    if (aim.listo) aim.dragYaw = wrap(aim.yaw - yaw);
    sY = yaw; sP = pitch; sR = tR; tiene = true; fuente = de;
  }
  fuenteT = performance.now();
  tembloroso = de === 'absoluta' || e.absolute === true;
  tY = yaw; tP = pitch;
  if (conRumbo) aim.giro = true;
  aim.listo = true;
}

export function iniciarPunteria() {
  if (escuchando) return;
  escuchando = true;
  inicio = performance.now();
  escuchar();
}
function escuchar() {
  window.addEventListener('deviceorientation', onOri);
  window.addEventListener('deviceorientationabsolute', onAbsoluta);
}

// iOS necesita permiso explícito (debe llamarse dentro de un toque del usuario).
export async function pedirPermisoSensores() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const r = await DeviceOrientationEvent.requestPermission();
      // en iPhone, lo que se registró antes del permiso puede quedar mudo: se registra otra vez
      if (r === 'granted' && escuchando) { window.removeEventListener('deviceorientation', onOri); window.removeEventListener('deviceorientationabsolute', onAbsoluta); escuchar(); }
    }
  } catch (e) { /* el usuario dijo que no */ }
  try {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      await DeviceMotionEvent.requestPermission();
    }
  } catch (e) { /* nada */ }
}

export function arrastrar(dx, dy) {
  if (!num(dx) || !num(dy)) return;
  aim.dragYaw = wrap(aim.dragYaw + dx);
  aim.dragPitch += dy;
  // Con giroscopio, arriba y abajo se apunta moviendo el celular: el dedo solo corrige. Sin este tope, deslizar para recargar
  // en la otra mitad de la pantalla dejaba la mira en el piso y al jugador «cubierto», sin poder disparar.
  if (aim.giro) aim.dragPitch = Math.max(-0.25, Math.min(0.25, aim.dragPitch));
  const base = tiene ? sP : 0;
  const tot = base + aim.dragPitch;
  if (tot > 1.25) aim.dragPitch -= tot - 1.25;
  if (tot < -1.1) aim.dragPitch -= tot + 1.1;
}

// Qué tanto se acerca la mira al sensor en dt. Quieto se filtra el pulso de la mano (más si está apuntando con la mira del
// arma) y al girar rápido la mira va casi pegada al celular: antes era un solo valor y quedaba un poco atrás en los giros.
// Con brújula, los temblores pequeños se filtran más.
function paso(err, dt) { const a = Math.abs(err); return 1 - Math.exp(-dt * (tembloroso ? Math.min(22, 4 + a * 120) : Math.min(60, 17 - 5 * aim.fino + a * 520))); }

/** Llamar una vez por cuadro dibujado (no por paso de simulación), con el tiempo real del cuadro. */
export function actualizarPunteria(dt) {
  if (!aim.listo && performance.now() - inicio > 1500) aim.listo = true;
  const py = aim.yaw, pp = aim.pitch;
  if (tiene) {
    const eY = wrap(tY - sY), eP = tP - sP, eR = wrap(tR - sR);
    sY = wrap(sY + eY * paso(eY, dt));
    sP += eP * paso(eP, dt);
    sR = wrap(sR + eR * paso(eR, dt));
  }
  aim.roll = tiene ? sR : 0;
  aim.yaw = wrap((tiene ? sY : 0) + aim.dragYaw);
  aim.pitch = Math.max(-1.25, Math.min(1.25, (tiene ? sP : 0) + aim.dragPitch));
  // por cada 1/60 s, para que el balanceo del arma sea igual a 30, 60 o 90 cuadros por segundo
  const n = dt > 0.001 ? (1 / 60) / dt : 0;
  aim.deltaYaw = wrap(aim.yaw - py) * n;
  aim.deltaPitch = (aim.pitch - pp) * n;
}

/** Quita la inclinación agregada con el dedo: con el sensor, dejaría el piso dibujado fuera del piso real. */
export function centrarArrastre() { if (tiene) aim.dragPitch = 0; }

// Al rotar la pantalla: tomar el giro nuevo sin animación.
export function alRotarPantalla() { if (!tiene) return; angPrev = null; calcularGiro(); aim.roll = sR; }
