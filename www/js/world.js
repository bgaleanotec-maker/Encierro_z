// Cámara del jugador y proyección 3D -> pantalla.
// OJO: altura del punto de vista sobre el piso (m). Es un enlace vivo: todos los módulos
// que importan OJO ven el valor nuevo. Con la cámara real es la altura del celular
// (sostenido como un arma, 1,35 m por defecto); en la escena virtual sin cámara, los ojos.
export const OJO_ESCENA = 1.6;
export let OJO = OJO_ESCENA;
export function ponerOjo(h) {
  const v = +h;
  if (v > 0.3 && v < 2.5) OJO = v;
  return OJO;
}

// Distancia horizontal al punto del piso que queda bajo la mira, con el celular a altura h
// e inclinado pitch (rad, negativo = hacia abajo). Infinity si la mira no apunta al piso.
export function distanciaPiso(pitch, h) {
  const alto = h === undefined ? OJO : h;
  if (!(pitch < -0.005)) return Infinity;
  return alto / Math.tan(-pitch);
}

// Fila de la pantalla donde queda el horizonte (sin giro). Igual que la proyección de un
// punto infinitamente lejano a la altura del ojo.
export function horizonteY() { return cam.cy + Math.tan(cam.pitch) * cam.focal; }

// Contraste extra para fondos oscuros (0 = nada, 1 = máximo). Lo pone luz.js según el brillo de la cámara:
// los zombis llevan un halo claro detrás y el arma más luz de borde, para no perderse en lo negro.
export const luzAmbiente = { contraste: 0 };

export const cam = {
  yaw: 0, pitch: 0, W: 1, H: 1, focal: 1, cx: 0, cy: 0,
  fx: 0, fy: 0, fz: 1, rx: 1, rz: 0, ux: 0, uy: 1, uz: 0,
  shakeX: 0, shakeY: 0,
};

// fov se aplica al lado LARGO de la pantalla: horizontal en apaisado, vertical en
// vertical. Así los zombis no se ven diminutos con el celular de pie. La focal se
// recalcula en cada cuadro, de modo que al rotar la pantalla se ajusta sola.
export function ponerCamara(yaw, pitch, W, H, fov, shakeX, shakeY) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  cam.yaw = yaw; cam.pitch = pitch; cam.W = W; cam.H = H;
  cam.fx = sy * cp; cam.fy = sp; cam.fz = cy * cp;
  cam.rx = cy; cam.rz = -sy;
  cam.ux = -sy * sp; cam.uy = cp; cam.uz = -cy * sp;
  cam.focal = (Math.max(W, H) / 2) / Math.tan(fov / 2);
  cam.cx = W / 2 + (shakeX || 0);
  cam.cy = H / 2 + (shakeY || 0);
}

// Proyecta (x,y,z) relativo al ojo. Devuelve false si queda detrás o muy cerca.
export function proyectar(x, y, z, out, minDepth) {
  const d = x * cam.fx + y * cam.fy + z * cam.fz;
  if (d < (minDepth === undefined ? 0.3 : minDepth)) { out.d = d; return false; }
  const r = x * cam.rx + z * cam.rz;
  const u = x * cam.ux + y * cam.uy + z * cam.uz;
  const s = cam.focal / d;
  out.x = cam.cx + r * s;
  out.y = cam.cy - u * s;
  out.d = d;
  out.s = s;
  return true;
}

// Componentes en pantalla (sin dividir) para indicadores fuera de cuadro.
export function direccionPantalla(x, y, z, out) {
  out.r = x * cam.rx + z * cam.rz;
  out.u = x * cam.ux + y * cam.uy + z * cam.uz;
  out.d = x * cam.fx + y * cam.fy + z * cam.fz;
}
