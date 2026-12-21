// Puntería: giroscopio (deviceorientation) + desplazamiento por arrastre.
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
  giro: false,        // hay eventos de orientación
  listo: false,       // ya se decidió si hay giroscopio o no
  dragYaw: 0, dragPitch: 0,
  deltaYaw: 0, deltaPitch: 0, // cambio del último cuadro (para balanceo del arma)
};

let tY = 0, tP = 0, sY = 0, sP = 0, tiene = false, inicio = 0, escuchando = false;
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

function onOri(e) {
  if (e.alpha == null && e.beta == null && e.gamma == null) return;
  const a = (e.alpha || 0) * D2R, b = (e.beta || 0) * D2R, g = (e.gamma || 0) * D2R;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  // Dirección de la cámara trasera = -(tercera columna de Rz(a)Rx(b)Ry(g)), marco tierra (x=este, y=norte, z=arriba)
  const fx = -(ca * sg + sa * sb * cg);
  const fy = -(sa * sg - ca * sb * cg);
  const fz = -(cb * cg);
  // La dirección de la cámara trasera no depende de cómo esté girada la pantalla:
  // yaw y pitch no saltan al pasar de vertical a horizontal.
  const yaw = Math.atan2(fx, fy);
  const pitch = Math.asin(Math.max(-1, Math.min(1, fz)));
  // Componente vertical (tierra) de los ejes x e y del aparato.
  gx = -cb * sg; gyz = sb;
  calcularGiro();
  if (!tiene) { sY = yaw; sP = pitch; tiene = true; }
  tY = yaw; tP = pitch;
  aim.giro = true;
  aim.listo = true;
}

export function iniciarPunteria() {
  if (escuchando) return;
  escuchando = true;
  inicio = performance.now();
  window.addEventListener('deviceorientation', onOri);
}

// iOS necesita permiso explícito (debe llamarse dentro de un toque del usuario).
export async function pedirPermisoSensores() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      await DeviceOrientationEvent.requestPermission();
    }
  } catch (e) { /* el usuario dijo que no */ }
  try {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      await DeviceMotionEvent.requestPermission();
    }
  } catch (e) { /* nada */ }
}

export function arrastrar(dx, dy) {
  aim.dragYaw = wrap(aim.dragYaw + dx);
  aim.dragPitch += dy;
  const base = tiene ? sP : 0;
  const tot = base + aim.dragPitch;
  if (tot > 1.25) aim.dragPitch -= tot - 1.25;
  if (tot < -1.1) aim.dragPitch -= tot + 1.1;
}

export function actualizarPunteria(dt) {
  if (!aim.listo && performance.now() - inicio > 1500) aim.listo = true;
  const py = aim.yaw, pp = aim.pitch;
  if (tiene) {
    const k = 1 - Math.exp(-dt * 22);
    sY = wrap(sY + wrap(tY - sY) * k);
    sP += (tP - sP) * k;
    sR = wrap(sR + wrap(tR - sR) * k);
  }
  aim.roll = tiene ? sR : 0;
  aim.yaw = wrap((tiene ? sY : 0) + aim.dragYaw);
  aim.pitch = Math.max(-1.25, Math.min(1.25, (tiene ? sP : 0) + aim.dragPitch));
  aim.deltaYaw = wrap(aim.yaw - py);
  aim.deltaPitch = aim.pitch - pp;
}

export function centrarArrastre() { aim.dragPitch = 0; }

// Al rotar la pantalla: tomar el giro nuevo sin animación.
export function alRotarPantalla() { if (!tiene) return; angPrev = null; calcularGiro(); aim.roll = sR; }
