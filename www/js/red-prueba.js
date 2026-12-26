// «Probar conexión»: ¿por qué no se unen los celulares? Mide desde este celular lo que hace falta para una sala y lo dice en
// palabras del jugador, con una línea técnica debajo para copiar o fotografiar. Se carga solo al tocarlo (o con ?red=1).
//
// Qué mira, en orden: 1) si el navegador trae WebRTC; 2) si responde el servidor de salas (el que presenta a los celulares);
// 3) si la red deja salir y con qué clase de puerta (STUN); 4) si el relevo (TURN) o el puente propio dan paso.
// Nada sale del celular: el resultado no lleva direcciones IP, códigos de sala ni nombres.
import { CONFIG } from './config.js';
import * as net from './net.js';
import { t } from './i18n.js';

const ESPERA = 8000;

/** Junta los caminos que ofrece este celular. solo: 'relay' deja nada más que el relevo. */
function caminos(iceServers, solo, Pc = globalThis.RTCPeerConnection) {
  return new Promise((res) => {
    const l = []; let pc = null, hecho = false;
    const fin = () => { if (hecho) return; hecho = true; clearTimeout(x); try { pc.close(); } catch (e) { /* ya cerrada */ } res(l); };
    const x = setTimeout(fin, ESPERA);
    try {
      pc = new Pc({ iceServers, iceTransportPolicy: solo || 'all' });
      pc.onicecandidate = (e) => {
        if (!e.candidate) return fin();
        const c = e.candidate;
        if (c.candidate) l.push({ tipo: c.type, proto: c.protocol, dir: c.address, puerto: c.port, relevo: c.relayProtocol || '' });
        if (solo === 'relay' && c.type === 'relay') fin();
      };
      pc.createDataChannel('prueba');
      pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(fin);
    } catch (e) { fin(); }
  });
}
/**
 * Clase de red según las direcciones públicas que devolvieron dos servidores STUN:
 *   'bloqueada' ninguna · 'abierta' la misma para los dos · 'estricta' una distinta para cada uno (el amigo no puede adivinar
 *   por cuál entrar: típico de datos móviles y redes de empresa)
 */
export function claseDeRed(lista) {
  const p = lista.filter((c) => c.tipo === 'srflx' && c.proto === 'udp' && !String(c.dir).includes(':'));
  if (!p.length) return lista.some((c) => c.tipo === 'srflx' || (c.tipo === 'host' && /^[23][0-9a-f]{3}:/i.test(String(c.dir)))) ? 'abierta' : 'bloqueada';
  return new Set(p.map((c) => c.dir + ' ' + c.puerto)).size > 1 ? 'estricta' : 'abierta';
}
/** Qué decirle al jugador: 'navegador' | 'servidor' | 'bien' | 'bloqueada' | 'estricta' | 'abierta'. */
export function veredicto(r) {
  if (!r.webrtc) return 'navegador';
  if (r.puente) return 'bien'; // también sirve de servidor de salas
  if (!r.servidor) return 'servidor';
  if (r.relevo) return 'bien';
  return r.red;
}
/** Hace todas las pruebas. avance(texto): para la pantalla. */
export async function probar(avance = () => {}) {
  const r = { webrtc: typeof RTCPeerConnection === 'function', servidor: false, servidorMs: 0, red: 'bloqueada', relevo: false, relevoPor: '', hayRelevo: false, puente: false, hayPuente: false };
  if (!r.webrtc) return r;
  avance('servidor');
  const s = await net.probarServidor(ESPERA); r.servidor = s.ok; r.servidorMs = s.ms;
  avance('red');
  const ice = await net.servidoresHielo();
  const esTurn = (x) => [].concat(x.urls).some((u) => /^turns?:/.test(u));
  r.red = claseDeRed(await caminos(ice.filter((x) => !esTurn(x))));
  const turn = ice.filter(esTurn);
  r.hayRelevo = turn.length > 0;
  if (r.hayRelevo) {
    avance('relevo');
    const c = (await caminos(turn, 'relay')).find((x) => x.tipo === 'relay');
    r.relevo = !!c; r.relevoPor = c ? c.relevo : '';
  }
  avance('relevo');
  const p = await net.probarPuente(ESPERA); r.hayPuente = p.hay; r.puente = p.ok;
  return r;
}

const hora = (ms) => { const d = new Date(ms); return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':'); };
/** Texto para copiar o fotografiar. Siempre en español y corto: lo lee quien arregla el juego. */
export function informe(r) {
  const n = globalThis.navigator || {}, u = String(n.userAgent || ''), c = n.connection || {};
  const eq = `${(/Android ([\d.]+)/.exec(u) || ['', '?'])[1]} · ${/; wv\)/.test(u) ? 'app' : 'web'} ${(/Chrome\/(\d+)/.exec(u) || ['', '?'])[1]} · ${c.type || c.effectiveType || 'red ?'}`;
  const l = [`${CONFIG.nombre} ${CONFIG.version} (${CONFIG.versionCode}) · Android ${eq}`,
    `resultado: ${veredicto(r)} · salas: ${r.servidor ? 'sí ' + r.servidorMs + ' ms' : 'no'} · red: ${r.red} · relevo: ${r.hayRelevo ? (r.relevo ? 'sí ' + r.relevoPor : 'no responde') : 'no hay'} · puente: ${r.hayPuente ? (r.puente ? 'sí' : 'no responde') : 'no hay'}`];
  for (const p of net.bitacora().slice(-12)) l.push(`${hora(p.t)} ${p.que}${p.dato ? ': ' + p.dato : ''}`);
  return l.join('\n');
}

let capa = null;
const PASOS = { servidor: 'redp.paso.servidor', red: 'redp.paso.red', relevo: 'redp.paso.relevo' };
/** Abre la pantalla y prueba. Devuelve el resultado. */
export async function abrir() {
  cerrar();
  const nuevo = (e, txt, css) => { const x = document.createElement(e); if (txt) x.textContent = txt; if (css) x.style.cssText = css; return x; };
  const mia = capa = nuevo('div', '', 'position:fixed;inset:0;z-index:250;background:#0b0b0d;color:#f3f5f6;overflow:auto;padding:max(24px,env(safe-area-inset-top)) 20px 24px;display:grid;align-content:start;justify-items:center;gap:14px;font:16px/1.45 system-ui,sans-serif;text-align:center');
  mia.id = 'redPrueba'; mia.setAttribute('role', 'dialog'); mia.setAttribute('aria-modal', 'true'); mia.setAttribute('aria-label', t('redp.titulo'));
  const ancho = 'max-width:440px;width:100%;margin:0;';
  const h = nuevo('h2', t('redp.titulo'), ancho), p = nuevo('p', t('redp.paso.servidor'), ancho);
  p.id = 'redResultado'; p.setAttribute('role', 'status');
  const que = nuevo('p', '', ancho + 'color:#c3cace;'), pre = nuevo('pre', '', ancho + 'font:12px/1.5 ui-monospace,monospace;text-align:left;white-space:pre-wrap;overflow-wrap:anywhere;background:#15181b;border-radius:8px;padding:10px;user-select:text;-webkit-user-select:text');
  pre.id = 'redInforme'; pre.hidden = true;
  const copiar = nuevo('button', t('redp.copiar')), otra = nuevo('button', t('redp.otra')), volver = nuevo('button', t('nombre.volver'));
  for (const [b, c] of [[copiar, 'btn primario'], [otra, 'btn secundario'], [volver, 'btn texto']]) { b.type = 'button'; b.className = c; }
  copiar.hidden = otra.hidden = true;
  for (const x of [h, p, que, pre, copiar, otra, volver]) mia.appendChild(x);
  document.body.appendChild(mia);
  volver.addEventListener('click', cerrar); otra.addEventListener('click', abrir);
  copiar.addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(pre.textContent); ok = true; } catch (e) { ok = false; }
    copiar.textContent = t(ok ? 'errores.copiado' : 'redp.foto');
  });
  const r = await probar((x) => { if (capa === mia) p.textContent = t(PASOS[x]); });
  if (capa !== mia) return r;
  const v = veredicto(r);
  p.textContent = t('redp.' + v); p.style.fontWeight = '700';
  que.textContent = t('redp.' + v + '.que');
  pre.textContent = informe(r); pre.hidden = copiar.hidden = otra.hidden = false;
  return r;
}
export function cerrar() { if (capa) { capa.remove(); capa = null; } }
