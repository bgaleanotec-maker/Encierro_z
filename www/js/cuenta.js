// Cuenta del jugador: id anónimo, nombre y si tiene Pase. Módulo sin red.
//
//   1. getPlayer(): id anónimo local + nombre elegido (el invitado de WhatsApp juega así, sin login).
//   2. isPremium(): si hay Pase vigente. Lo escribe la tienda (www/js/tienda/) con aplicarPase().
//   3. purchase()/restore(): pasan la orden a la tienda. Sin tienda responden 'no-configurado'.
//   4. signInWithGoogle(): 'no-configurado' hasta integrar Firebase (docs/autenticacion.md).
//
// Qué se vende, la prueba y las reglas están en www/js/tienda/config.js. Los precios los da Google Play.
// Seguridad: lo guardado aquí es una copia para pintar la interfaz; la fuente de verdad es Google
// Play (docs/monetizacion.md). En la web no se vende nada.

const KEY_JUGADOR = 'sv.cuenta.v1';
const KEY_PASE = 'sv.pase.v1';
const KEY_AJUSTES = 'sv.ajustes.v1'; // nombre que ya guarda settings.js (solo lectura)

export const NOMBRE_MIN = 2;
export const NOMBRE_MAX = 16;

// ---------- almacenamiento (tolerante a modo privado / sin localStorage) ----------
function almacen() {
  try { return globalThis.localStorage || null; } catch (e) { return null; }
}
function leerJSON(k) {
  const s = almacen();
  if (!s) return null;
  try { const raw = s.getItem(k); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}
function escribirJSON(k, v) {
  const s = almacen();
  if (!s) return;
  try { s.setItem(k, JSON.stringify(v)); } catch (e) { /* lleno o bloqueado */ }
}

// ---------- jugador ----------
function nuevoId() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// Limpia el nombre: sin caracteres de control ni < > " ' ` (se muestra a otros jugadores),
// espacios colapsados, máximo NOMBRE_MAX caracteres. Devuelve '' si no es válido.
export function limpiarNombre(n) {
  let s = String(n == null ? '' : n)
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f<>"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  s = Array.from(s).slice(0, NOMBRE_MAX).join('').trim();
  return Array.from(s).length >= NOMBRE_MIN ? s : '';
}

let jugador = null;

function cargarJugador() {
  const g = leerJSON(KEY_JUGADOR);
  const ok = g && typeof g.id === 'string' && g.id.length >= 8;
  jugador = {
    id: ok ? g.id : nuevoId(),
    nombre: ok ? limpiarNombre(g.nombre) : '',
    proveedor: ok && g.proveedor === 'google' ? 'google' : 'local',
  };
  if (!jugador.nombre) {
    const a = leerJSON(KEY_AJUSTES);
    if (a && a.nombre) jugador.nombre = limpiarNombre(a.nombre);
  }
  if (!ok) escribirJSON(KEY_JUGADOR, jugador);
  return jugador;
}

// { id, nombre, proveedor: 'local' | 'google' }. El id es anónimo, nace en el dispositivo y no
// identifica a la persona. Con Google Sign-In se cambiará por el uid de Firebase (TODO abajo).
export function getPlayer() {
  if (!jugador) cargarJugador();
  return { id: jugador.id, nombre: jugador.nombre, proveedor: jugador.proveedor };
}

// Guarda el nombre si es válido. Devuelve el nombre guardado o '' si se rechazó.
export function setNombre(n) {
  if (!jugador) cargarJugador();
  const limpio = limpiarNombre(n);
  if (!limpio) return '';
  jugador.nombre = limpio;
  escribirJSON(KEY_JUGADOR, jugador);
  return limpio;
}

// ---------- Pase (derecho premium) ----------
const oyentes = new Set();

function esLocalDev() {
  try {
    const l = globalThis.location;
    if (!l) return false;
    const local = l.hostname === 'localhost' || l.hostname === '127.0.0.1';
    return local && l.protocol === 'http:' && /[?&]premium=1(?:&|$)/.test(l.search || '');
  } catch (e) { return false; }
}

function paseVigente(p, ahora) {
  if (!p || p.activo !== true) return false;
  if (p.expira == null) return true; // compra única sin vencimiento
  const t = typeof p.expira === 'number' ? p.expira : Date.parse(p.expira);
  return Number.isFinite(t) && t > ahora;
}

// true si hay un Pase vigente en caché, o en desarrollo con ?premium=1 en localhost (http).
export function isPremium(ahora = Date.now()) {
  if (esLocalDev()) return true;
  return paseVigente(leerJSON(KEY_PASE), ahora);
}

// Detalle del Pase en caché: { activo, plan, expira, fuente } o null.
export function getPase() {
  const p = leerJSON(KEY_PASE);
  return p && typeof p === 'object' ? { ...p } : null;
}

// Suscribe fn(premium:boolean, pase). Devuelve una función para darse de baja.
export function onEntitlementChange(fn) {
  if (typeof fn !== 'function') return () => {};
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

// Lo llama SOLO la tienda (www/js/tienda/index.js) cuando cambia lo comprado.
// pase = { activo, plan, expira (ms o ISO, null si no vence), fuente } o null para borrar.
export function aplicarPase(pase) {
  const antes = isPremium();
  if (pase == null) {
    const s = almacen();
    try { if (s) s.removeItem(KEY_PASE); } catch (e) { /* nada */ }
  } else {
    escribirJSON(KEY_PASE, {
      activo: pase.activo === true,
      plan: typeof pase.plan === 'string' ? pase.plan : null,
      expira: pase.expira == null ? null : pase.expira,
      fuente: typeof pase.fuente === 'string' ? pase.fuente : 'desconocida',
      revisado: Date.now(),
    });
  }
  const ahora = isPremium();
  if (ahora !== antes) {
    const p = getPase();
    for (const fn of Array.from(oyentes)) {
      try { fn(ahora, p); } catch (e) { /* un oyente roto no tumba a los demás */ }
    }
  }
  return ahora;
}

// ---------- proveedores ----------
const NO_CONFIG = Object.freeze({ ok: false, reason: 'no-configurado' });
const proveedores = { pagos: null, auth: null };

export function estadoProveedores() {
  return { pagos: proveedores.pagos ? proveedores.pagos.nombre : null, auth: proveedores.auth ? proveedores.auth.nombre : null };
}

// La tienda se registra aquí al arrancar: { nombre, comprar(id), restaurar() }. null la desconecta.
export function conectarPagos(p) {
  proveedores.pagos = p && typeof p.comprar === 'function' && typeof p.restaurar === 'function' ? p : null;
}
const comoAntes = (r) => (r && r.ok ? { ok: true } : { ok: false, reason: (r && r.razon) || 'error' });

// Compra un producto por su id de Play Console (p. ej. 'pase_encierro'). Nunca en la web.
export async function purchase(id) {
  return proveedores.pagos ? comoAntes(await proveedores.pagos.comprar(id)) : { ...NO_CONFIG };
}
// Restaura compras (reinstalación o celular nuevo con la misma cuenta de Google Play).
export async function restore() {
  return proveedores.pagos ? comoAntes(await proveedores.pagos.restaurar()) : { ...NO_CONFIG };
}

// Inicio de sesión opcional con Google (para guardar progreso entre dispositivos).
export async function signInWithGoogle() {
  if (!proveedores.auth) return { ...NO_CONFIG };
  // TODO(Firebase Auth): en la app, @capacitor-firebase/authentication:
  //   const r = await FirebaseAuthentication.signInWithGoogle();
  //   (requiere android/app/google-services.json y las huellas SHA-1/SHA-256 en Firebase).
  //   En la web: signInWithPopup(getAuth(), new GoogleAuthProvider()) del SDK web de Firebase.
  //   Luego: jugador.proveedor = 'google'; jugador.id = r.user.uid; escribirJSON(KEY_JUGADOR, jugador);
  //   El Pase no depende de esto: va con la cuenta de Google Play del celular.
  //   No guardar correo ni foto aquí: solo el uid y el nombre de jugador.
  return { ...NO_CONFIG };
}

// Solo para pruebas: olvida la copia en memoria y vuelve a leer del almacenamiento.
export function _reiniciarParaPruebas() {
  jugador = null;
  oyentes.clear();
  proveedores.pagos = null;
}
