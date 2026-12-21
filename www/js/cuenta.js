// Cuenta del jugador y "Pase" (suscripción). Módulo sin red y sin proveedor fijo.
//
// Hoy hace tres cosas, todas en el dispositivo:
//   1. getPlayer(): id anónimo local + nombre elegido (el invitado de WhatsApp juega así, sin login).
//   2. isPremium(): lee el derecho "Pase" guardado en caché (lo escribirá el proveedor de pagos).
//   3. purchase()/restore()/signInWithGoogle(): responden {ok:false, reason:'no-configurado'}
//      hasta que se conecte un proveedor (ver docs/monetizacion.md y docs/autenticacion.md).
//
// Seguridad: la caché local solo sirve para pintar la interfaz. En la app, la fuente de verdad
// es RevenueCat (que valida el token de compra contra Google Play en su servidor). En la web no
// se vende nada, así que editar localStorage en el navegador no da acceso a nada que se cobre.

const KEY_JUGADOR = 'sv.cuenta.v1';
const KEY_PASE = 'sv.pase.v1';
const KEY_AJUSTES = 'sv.ajustes.v1'; // nombre que ya guarda settings.js (solo lectura)

// Planes del Pase (precioCOP es solo referencia: el precio que ve el usuario lo da Play).
// Los ids deben coincidir con los productos/planes base de Play Console
// y con los paquetes de la "offering" de RevenueCat.
export const PLANES = Object.freeze({
  pase_mensual: Object.freeze({ id: 'pase_mensual', periodo: 'P1M', precioCOP: 7900 }),
  pase_trimestral: Object.freeze({ id: 'pase_trimestral', periodo: 'P3M', precioCOP: 19900 }),
  pase_anual: Object.freeze({ id: 'pase_anual', periodo: 'P1Y', precioCOP: 59900 }),
});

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

// Lo llama SOLO el código del proveedor de pagos (RevenueCat) tras leer customerInfo.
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

// ---------- proveedores (aún sin configurar) ----------
const NO_CONFIG = Object.freeze({ ok: false, reason: 'no-configurado' });

// Configuración que se llenará al integrar. Mientras sea null, todo responde 'no-configurado'.
const proveedores = { pagos: null, auth: null };

export function estadoProveedores() {
  return { pagos: proveedores.pagos ? proveedores.pagos.nombre : null, auth: proveedores.auth ? proveedores.auth.nombre : null };
}

// Compra un plan del Pase. Solo dentro de la app (Google Play Billing). Nunca en la web.
export async function purchase(planId) {
  if (!Object.prototype.hasOwnProperty.call(PLANES, planId)) return { ok: false, reason: 'plan-desconocido' };
  if (!proveedores.pagos) return { ...NO_CONFIG };
  // TODO(RevenueCat): con @revenuecat/purchases-capacitor:
  //   1. Al iniciar la app (solo si window.Capacitor.isNativePlatform()):
  //        await Purchases.configure({ apiKey: 'goog_…' /* clave pública Android de RevenueCat */,
  //                                    appUserID: getPlayer().id /* o el uid de Firebase */ });
  //   2. Aquí: const { current } = await Purchases.getOfferings();
  //        const pkg = current.availablePackages.find(p => p.product.identifier.startsWith(planId));
  //        const { customerInfo } = await Purchases.purchasePackage({ aPackage: pkg });
  //   3. const e = customerInfo.entitlements.active['premium'];
  //        aplicarPase(e ? { activo: true, plan: e.productIdentifier, expira: e.expirationDate, fuente: 'play' } : null);
  //   4. Si el usuario cancela, devolver { ok:false, reason:'cancelado' }.
  //   Validación: RevenueCat verifica el token con la Google Play Developer API (cuenta de servicio)
  //   y recibe las renovaciones/cancelaciones por notificaciones en tiempo real (Pub/Sub).
  // TODO(alternativa sin RevenueCat): @capgo/native-purchases + backend propio que valide el
  //   purchaseToken con purchases.subscriptionsv2.get y haga acknowledge en ≤3 días.
  return { ...NO_CONFIG };
}

// Restaura compras (reinstalación o celular nuevo con la misma cuenta de Google Play).
export async function restore() {
  if (!proveedores.pagos) return { ...NO_CONFIG };
  // TODO(RevenueCat): const { customerInfo } = await Purchases.restorePurchases();
  //   luego aplicarPase(...) igual que en purchase(). Llamar también Purchases.getCustomerInfo()
  //   al abrir la app para refrescar la caché (renovación, cancelación, reembolso).
  return { ...NO_CONFIG };
}

// Inicio de sesión opcional con Google (para guardar progreso entre dispositivos).
export async function signInWithGoogle() {
  if (!proveedores.auth) return { ...NO_CONFIG };
  // TODO(Firebase Auth): en la app, @capacitor-firebase/authentication:
  //   const r = await FirebaseAuthentication.signInWithGoogle();
  //   (requiere android/app/google-services.json y las huellas SHA-1/SHA-256 en Firebase).
  //   En la web: signInWithPopup(getAuth(), new GoogleAuthProvider()) del SDK web de Firebase.
  //   Luego: jugador.proveedor = 'google'; jugador.id = r.user.uid; escribirJSON(KEY_JUGADOR, jugador);
  //   y Purchases.logIn({ appUserID: r.user.uid }) para unir el Pase a la cuenta.
  //   No guardar correo ni foto aquí: solo el uid y el nombre de jugador.
  return { ...NO_CONFIG };
}

// Solo para pruebas: olvida la copia en memoria y vuelve a leer del almacenamiento.
export function _reiniciarParaPruebas() {
  jugador = null;
  oyentes.clear();
}
