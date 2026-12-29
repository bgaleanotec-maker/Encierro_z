// Servidor propio de las salas de Encierro Z, para Cloudflare Workers (plan gratuito). NO desplegado: ver README.md.
//
//   WS  /puente?sala&rol&… → el puente: la partida pasa por aquí cuando los celulares no logran unirse directo. Sin claves ni cuentas.
//   GET /relevo            → opcional: claves temporales de un relevo TURN de Cloudflare. La clave de verdad vive aquí, como secreto.
//   GET /peerjs/id         → un id nuevo para un invitado
//   WS  /peerjs?key&id&token → presenta a los celulares (mismo protocolo del servidor de PeerJS 1.x)
//
// Casi todas las partidas van directo entre los celulares. Por el puente pasan las que no pueden, cifradas en el camino (wss).
// No guarda nada: ni direcciones, ni códigos, ni nombres, ni mensajes.
import { DurableObject } from 'cloudflare:workers';

const TTL = 6 * 3600;              // s que vale cada clave del relevo: más que cualquier partida
const MAX_MENSAJE = 65536;         // una presentación pesa ~2-5 KB
const MUERTO_MS = 75000;           // el juego avisa «sigo aquí» cada 5 s: sin eso, ese celular ya no está
const LATIDO = '{"type":"HEARTBEAT"}';

const origenes = (env) => String(env.ORIGENES || '').split(',').map((x) => x.trim()).filter(Boolean);
function permitido(req, env) {
  const o = req.headers.get('Origin') || '', l = origenes(env);
  return !l.length || l.includes(o);
}
function cabeceras(req) {
  return { 'Access-Control-Allow-Origin': req.headers.get('Origin') || '*', 'Vary': 'Origin', 'Cache-Control': 'no-store' };
}
const json = (req, m, status = 200) => new Response(JSON.stringify(m), { status, headers: { ...cabeceras(req), 'Content-Type': 'application/json' } });

async function relevo(req, env) {
  if (!env.TURN_ID || !env.TURN_CLAVE) return json(req, { iceServers: [], ttl: 86400 }); // sin relevo TURN: queda el puente
  const ip = req.headers.get('CF-Connecting-IP') || '';
  if (env.LIMITE) { const { success } = await env.LIMITE.limit({ key: ip }); if (!success) return json(req, { error: 'demasiadas' }, 429); }
  const base = env.TURN_API || 'https://rtc.live.cloudflare.com';
  const r = await fetch(`${base}/v1/turn/keys/${env.TURN_ID}/credentials/generate-ice-servers`, {
    method: 'POST', headers: { Authorization: `Bearer ${env.TURN_CLAVE}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: TTL }),
  });
  if (!r.ok) return json(req, { error: 'relevo ' + r.status }, 502); // sin el detalle: podría traer datos de la cuenta
  const m = await r.json();
  return json(req, { iceServers: [].concat(m.iceServers || []), ttl: TTL });
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cabeceras(req), 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Allow-Headers': 'Content-Type' } });
    if (req.method !== 'GET') return json(req, { error: 'solo GET' }, 405);
    if (u.pathname === '/') return new Response('Salas de Encierro Z: bien', { headers: cabeceras(req) });
    if (!permitido(req, env)) return json(req, { error: 'origen' }, 403);
    if (u.pathname === '/relevo') return relevo(req, env);
    if (/^\/[\w-]+\/id$/.test(u.pathname)) return new Response(crypto.randomUUID(), { headers: { ...cabeceras(req), 'Content-Type': 'text/plain' } });
    if (u.pathname === '/puente') {
      if ((req.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return json(req, { error: 'websocket' }, 426);
      const sala = u.searchParams.get('sala') || '';
      if (!/^[A-Za-z0-9-]{4,64}$/.test(sala)) return json(req, { error: 'sala' }, 400);
      return env.PUENTES.get(env.PUENTES.idFromName(sala)).fetch(req);
    }
    if (u.pathname === '/peerjs') {
      if ((req.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return json(req, { error: 'websocket' }, 426);
      return env.SALAS.get(env.SALAS.idFromName('todas')).fetch(req);
    }
    return json(req, { error: 'no existe' }, 404);
  },
};

/** Los celulares conectados. Duerme entre mensajes (hibernación): estar esperando en una sala no gasta. */
export class Salas extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // El «sigo aquí» se contesta sin despertar al objeto. PeerJS ignora la respuesta.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(LATIDO, LATIDO));
  }
  /** La línea viva de ese id, o null. Las que llevan rato calladas (celular apagado, app congelada) se cierran. */
  de(id) {
    let mejor = null;
    for (const w of this.ctx.getWebSockets(id)) {
      const a = w.deserializeAttachment() || {};
      if (w.readyState !== 1) continue;
      const visto = Math.max(a.desde || 0, +(this.ctx.getWebSocketAutoResponseTimestamp(w) || 0));
      if (Date.now() - visto > MUERTO_MS) { try { w.close(1001, 'callado'); } catch (e) { /* ya cerrada */ } continue; }
      if (!mejor || a.desde > mejor.a.desde) mejor = { w, a };
    }
    return mejor;
  }
  async fetch(req) {
    const q = new URL(req.url).searchParams, id = q.get('id') || '', token = q.get('token') || '';
    const { 0: cliente, 1: servidor } = new WebSocketPair();
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9 _-]{0,62}[A-Za-z0-9])?$/.test(id) || !token || token.length > 64) {
      servidor.accept(); servidor.send(JSON.stringify({ type: 'ERROR', payload: { msg: 'No id, token, or key supplied to websocket server' } })); servidor.close(1008, 'datos');
      return new Response(null, { status: 101, webSocket: cliente });
    }
    const otro = this.de(id);
    if (otro && otro.a.token !== token) { // el código ya lo tiene otra sala
      servidor.accept(); servidor.send(JSON.stringify({ type: 'ID-TAKEN', payload: { msg: 'ID is taken' } })); servidor.close(1008, 'ocupado');
      return new Response(null, { status: 101, webSocket: cliente });
    }
    this.ctx.acceptWebSocket(servidor, [id]);
    servidor.serializeAttachment({ id, token, desde: Date.now() });
    if (otro) { try { otro.w.close(1000, 'reemplazada'); } catch (e) { /* ya cerrada */ } } // el mismo celular abrió otra línea
    servidor.send('{"type":"OPEN"}');
    return new Response(null, { status: 101, webSocket: cliente });
  }
  webSocketMessage(w, x) {
    if (typeof x !== 'string' || x.length > MAX_MENSAJE) return;
    let m; try { m = JSON.parse(x); } catch (e) { return; }
    if (!m || !['OFFER', 'ANSWER', 'CANDIDATE', 'LEAVE', 'EXPIRE'].includes(m.type) || typeof m.dst !== 'string' || m.dst.length > 64) return;
    const { id } = w.deserializeAttachment();
    const d = this.de(m.dst);
    if (d) { try { d.w.send(JSON.stringify({ type: m.type, src: id, dst: m.dst, payload: m.payload })); return; } catch (e) { /* se cerró en este instante */ } }
    // No está: se dice de una vez y el juego vuelve a intentar (el servidor de PeerJS tarda 5 s en decirlo).
    if (m.type === 'OFFER') w.send(JSON.stringify({ type: 'EXPIRE', src: m.dst, dst: id }));
  }
  webSocketClose(w, codigo) { try { w.close(codigo === 1005 || codigo === 1006 ? 1000 : codigo); } catch (e) { /* ya cerrada */ } }
  webSocketError() { /* se cierra sola */ }
}

/**
 * El puente de una sala. El anfitrión tiene una línea y cada invitado la suya; aquí solo se pasan los mensajes de una a otra.
 * Hacia el anfitrión y desde él, cada mensaje lleva delante de quién o para quién es:
 *   'o<id>' llegó un invitado · 'c<id>' se fue (o el anfitrión lo saca) · 'm<id>|texto'. El invitado manda y recibe 'm' + texto.
 * En un mismo envío pueden venir varios, uno por línea: Cloudflare cuenta envíos recibidos, y así una sala de 8 gasta poco.
 * Cierres que entiende el juego: 4404 no hay anfitrión · 4409 el código lo tiene otra sala · 4410 el anfitrión se fue · 4429 llena o abuso.
 */
const MAX_INVITADOS = 16, MAX_TEXTO = 65536, POR_SEGUNDO = 40, RAFAGA = 200;
export class Puentes extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'p')); // «sigo aquí» sin despertar al objeto
    this.cupos = new WeakMap();
  }
  viva(w) {
    if (w.readyState !== 1) return false;
    const a = w.deserializeAttachment() || {}, visto = Math.max(a.desde || 0, a.visto || 0, +(this.ctx.getWebSocketAutoResponseTimestamp(w) || 0));
    if (Date.now() - visto <= MUERTO_MS) return true;
    try { w.close(1001, 'callado'); } catch (e) { /* ya cerrada */ }
    return false;
  }
  anfitrion() { return this.ctx.getWebSockets('a').filter((w) => this.viva(w)).sort((x, y) => y.deserializeAttachment().desde - x.deserializeAttachment().desde)[0] || null; }
  async fetch(req) {
    const q = new URL(req.url).searchParams, rol = q.get('rol'), id = q.get('id') || '', llave = q.get('llave') || '';
    const { 0: cliente, 1: w } = new WebSocketPair(), res = new Response(null, { status: 101, webSocket: cliente });
    const no = (cod, por) => { w.accept(); w.close(cod, por); return res; };
    const host = this.anfitrion();
    if (rol === 'a') {
      if (!/^[0-9a-f]{32}$/.test(llave)) return no(1008, 'llave');
      if (host && host.deserializeAttachment().llave !== llave) return no(4409, 'ocupada');
      this.ctx.acceptWebSocket(w, ['a']); w.serializeAttachment({ rol, llave, desde: Date.now() });
      // La línea nueva no conoce a los de antes: se cierran y vuelven a entrar solos.
      if (host) { try { host.close(1000, 'reemplazada'); } catch (e) { /* ya cerrada */ } }
      for (const g of this.ctx.getWebSockets('i')) { try { g.close(4410, 'anfitrion'); } catch (e) { /* ya cerrada */ } }
      w.send('ok'); return res;
    }
    if (rol !== 'i' || !/^[0-9a-z]{6,32}$/.test(id)) return no(1008, 'datos');
    if (!host) return no(4404, 'sin anfitrion');
    if (this.ctx.getWebSockets('i').filter((x) => x.readyState === 1).length >= MAX_INVITADOS || this.ctx.getWebSockets('i:' + id).length) return no(4429, 'llena');
    this.ctx.acceptWebSocket(w, ['i', 'i:' + id]); w.serializeAttachment({ rol, id, desde: Date.now() });
    host.send('o' + id); w.send('ok');
    return res;
  }
  cupo(w) {
    const a = Date.now(), c = this.cupos.get(w) || { n: RAFAGA, t: a };
    c.n = Math.min(RAFAGA, c.n + (a - c.t) * POR_SEGUNDO / 1000) - 1; c.t = a; this.cupos.set(w, c);
    return c.n > 0;
  }
  webSocketMessage(w, x) {
    const a = w.deserializeAttachment() || {};
    if (typeof x !== 'string' || x.length > MAX_TEXTO) return;
    if (a.rol === 'i') {
      if (!this.cupo(w)) { w.close(4429, 'abuso'); return; }
      const l = x.split('\n').filter((y) => y[0] === 'm'), h = l.length && this.anfitrion();
      if (h) h.send(l.map((y) => 'm' + a.id + '|' + y.slice(1)).join('\n'));
      return;
    }
    const para = new Map(), sacar = [];
    for (const y of x.split('\n')) {
      const n = y.indexOf('|'), id = y[0] === 'm' ? y.slice(1, n) : y.slice(1);
      if ((y[0] === 'm' && n < 2) || !/^[0-9a-z]{6,32}$/.test(id)) continue;
      if (y[0] === 'c') sacar.push(id); else if (y[0] === 'm') { if (!para.has(id)) para.set(id, []); para.get(id).push('m' + y.slice(n + 1)); }
    }
    const a1 = (id, f) => { for (const g of this.ctx.getWebSockets('i:' + id)) { try { f(g); } catch (e) { /* se cerró en este instante */ } } };
    for (const [id, l] of para) a1(id, (g) => g.send(l.join('\n')));
    for (const id of sacar) a1(id, (g) => g.close(1000, 'sacado'));
  }
  webSocketClose(w) {
    const a = w.deserializeAttachment() || {};
    try { w.close(1000); } catch (e) { /* ya cerrada */ }
    if (a.rol === 'i') { const h = this.anfitrion(); if (h) h.send('c' + a.id); return; }
    if (this.ctx.getWebSockets('a').some((x) => x !== w && x.readyState === 1)) return; // ya abrió otra
    for (const g of this.ctx.getWebSockets('i')) { try { g.close(4410, 'anfitrion'); } catch (e) { /* ya cerrada */ } }
  }
  webSocketError(w) { this.webSocketClose(w); }
}
