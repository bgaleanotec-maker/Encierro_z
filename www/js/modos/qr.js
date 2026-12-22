// Código QR del enlace de la sala (para unirse en el mismo cuarto: el otro lo escanea con la cámara del celular).
// Usa qrcode-generator (MIT, www/vendor/qrcode/), cargado solo cuando se muestra. Sin red.
let lib = null;
async function cargar() {
  if (!lib) lib = import('../../vendor/qrcode/qrcode.mjs').then((m) => m.default || m.qrcode);
  return lib;
}

/** Matriz booleana (true = módulo oscuro) del texto, con corrección de errores M. */
export async function matriz(texto) {
  const qrcode = await cargar();
  const q = qrcode(0, 'M');
  q.addData(String(texto), 'Byte');
  q.make();
  const n = q.getModuleCount();
  const m = [];
  for (let y = 0; y < n; y++) { const fila = []; for (let x = 0; x < n; x++) fila.push(q.isDark(y, x)); m.push(fila); }
  return m;
}

/** Dibuja el QR en un canvas (lado px), con margen blanco de 4 módulos. Devuelve la matriz. */
export async function pintar(canvas, texto, lado) {
  const m = await matriz(texto);
  const n = m.length, borde = 4, total = n + borde * 2;
  const L = lado || 220;
  const k = Math.max(1, Math.floor(L / total));
  canvas.width = canvas.height = k * total;
  const g = canvas.getContext && canvas.getContext('2d');
  if (!g) return m;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#000000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) g.fillRect((x + borde) * k, (y + borde) * k, k, k);
  return m;
}
