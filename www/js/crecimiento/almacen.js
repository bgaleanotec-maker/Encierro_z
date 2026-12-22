// Almacenamiento local tolerante (modo privado, sin localStorage, JSON dañado).
// Todo lo de crecimiento vive solo en el teléfono: no hay servidor detrás.
function ls() { try { return globalThis.localStorage || null; } catch (e) { return null; } }

export function leer(k, def) {
  const s = ls();
  if (!s) return def;
  try {
    const raw = s.getItem(k);
    if (!raw) return def;
    const v = JSON.parse(raw);
    return v && typeof v === 'object' ? v : def;
  } catch (e) { return def; }
}

export function escribir(k, v) {
  const s = ls();
  if (!s) return;
  try { s.setItem(k, JSON.stringify(v)); } catch (e) { /* lleno o bloqueado: se pierde sin romper el juego */ }
}

/** Fecha local del teléfono como 'AAAA-MM-DD'. */
export function fechaLocal(d) {
  const x = d instanceof Date ? d : new Date(d == null ? Date.now() : d);
  const p = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
}

/** Suma días a una fecha 'AAAA-MM-DD' (sin problemas de horario de verano: usa mediodía UTC). */
export function sumarDias(fecha, n) {
  const [a, m, d] = String(fecha).split('-').map(Number);
  const x = new Date(Date.UTC(a, (m || 1) - 1, d || 1, 12));
  x.setUTCDate(x.getUTCDate() + n);
  const p = (k) => String(k).padStart(2, '0');
  return `${x.getUTCFullYear()}-${p(x.getUTCMonth() + 1)}-${p(x.getUTCDate())}`;
}

/** FNV-1a de 32 bits: el mismo texto da el mismo número en todos los teléfonos. */
export function hash(s) {
  let h = 0x811c9dc5;
  const str = String(s);
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export function escHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
