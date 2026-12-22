// Puerta de entrada de la tienda. El resto del juego solo usa lo que exporta este archivo.
//
//   iniciarTienda({ web })          al arrancar. web: true = invitado en el navegador (sin tienda).
//   montarBoton(contenedor, antes)  botón "Tienda" en el menú.
//   permisos({ modo, invitado })    qué está abierto: .arma(id) .escenario(id) .jugar .crearSala
//   abrirPartida({ modo, invitado }) al empezar cada partida; devuelve permisos + municionIlimitada + extra.
//   cerrarPartida()                 al terminar o salir.
//   bloqueo('arma'|'sala'|'modo'|'escenario', nombre)  texto para explicar por qué algo está cerrado.
import { TIENDA } from './config.js';
import { crearTienda } from './nucleo.js';
import { crearVerificador } from './verificador.js';
import { crearSimulado } from './proveedores/simulado.js';
import { crearPlayApp } from './proveedores/play-app.js';
import { crearPlayChrome } from './proveedores/play-chrome.js';
import * as UI from './ui.js';
import * as Aspectos from './aspectos.js';
import { tt } from './textos.js';
import { getLang } from '../i18n.js';
import { getPlayer, aplicarPase, conectarPagos } from '../cuenta.js';

let T = null, web = false;

function almacen() { try { return globalThis.localStorage || null; } catch (e) { return null; } }

function proveedorDe(cfg, al) {
  switch (cfg.cobro.proveedor) {
    case 'simulado': return crearSimulado({ almacen: al, idioma: getLang(), pais: paisDe(), preguntar: UI.preguntarSimulado });
    case 'play-app': return crearPlayApp();
    case 'play-chrome': return cfg.cobro.verificador ? crearPlayChrome({ idioma: getLang() }) : null;
    default: return null;
  }
}
function paisDe() { const m = /[-_]([A-Z]{2})\b/.exec((globalThis.navigator && navigator.language) || ''); return m ? m[1] : 'CO'; }

export function iniciarTienda(op = {}) {
  if (T) return T;
  web = !!op.web;
  const al = almacen();
  const cfg = op.cfg || TIENDA;
  T = crearTienda({ cfg, almacen: al, proveedor: web ? null : op.proveedor || proveedorDe(cfg, al), verificar: web ? null : crearVerificador(cfg.cobro.verificador), jugador: () => getPlayer().id });
  UI.conectarUI(T);
  Aspectos.conectar((arma) => (web ? '' : T.aspecto(arma)));
  if (!web) {
    // cuenta.js sigue respondiendo isPremium() y avisando cambios.
    const pasar = () => { const e = T.estado(); aplicarPase(e.pase.activo ? { activo: true, plan: e.pase.producto, expira: e.pase.vence || null, fuente: e.simulado ? 'simulado' : 'play' } : null); };
    T.alCambiar(pasar);
    conectarPagos({ nombre: cfg.cobro.proveedor, comprar: T.comprar, restaurar: T.sincronizar });
    T.iniciar();
    // Al volver a la app se mira de nuevo: así aparece un pago que estaba en proceso.
    if (globalThis.document && document.addEventListener) document.addEventListener('visibilitychange', () => { if (!document.hidden && !T.estado().enPartida) T.sincronizar(); });
  }
  return T;
}

const ctx = (c) => ({ ...(c || {}), web });
export const permisos = (c) => T.permisos(ctx(c));
export const abrirPartida = (c) => T.abrirPartida(ctx(c));
export const cerrarPartida = () => { if (T) T.cerrarPartida(); };
export const partida = () => (T ? T.partida() : null);
export const abrirTienda = (fin) => (web ? false : UI.abrir(fin));
export const montarBoton = (c, antes) => { if (!web) UI.montarBoton(c, antes); };
export const alCambiar = (f) => T.alCambiar(f);

const CLAVES = { arma: 'bloqArma', sala: 'bloqSala', modo: 'bloqModo', escenario: 'bloqEsc' };
export const bloqueo = (que, nombre) => tt(CLAVES[que] || 'bloqModo', { arma: nombre || '' });
