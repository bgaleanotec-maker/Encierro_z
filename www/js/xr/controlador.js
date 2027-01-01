// Sesión WebXR 'immersive-ar': piso por hit-test, anclajes, profundidad, luz, disparo y límite de área.
// No dibuja nada: recibe una "vista" (three.js en el celular, nada en las pruebas) y una "ui" (capa HTML).
import { marcarXR } from '../armas/destello.js';
import { LogicaAR } from './logica.js';
import { posicionDe, ejeYDe, frenteDe, distPiso } from './mat.js';
import { leerPlano } from './planos.js';
import { tipoProfundidad, zombiTapado, profundidadCentro } from './profundidad.js';
import { tx } from './textos.js';

export const FUNCIONES_OPCIONALES = ['anchors', 'depth-sensing', 'dom-overlay', 'light-estimation', 'plane-detection'];

/** Opciones de requestSession('immersive-ar'). raiz: elemento HTML que queda visible encima de la cámara. */
export function opcionesSesion(raiz) {
  const init = {
    requiredFeatures: ['hit-test', 'local-floor'],
    optionalFeatures: FUNCIONES_OPCIONALES.slice(),
    depthSensing: {
      usagePreference: ['gpu-optimized', 'cpu-optimized'],
      dataFormatPreference: ['luminance-alpha', 'float32'],
    },
  };
  if (raiz) init.domOverlay = { root: raiz };
  return init;
}

export class ErrorAR extends Error {
  constructor(codigo, causa) {
    super(codigo);
    this.codigo = codigo; // 'no-soportado' | 'rechazado'
    this.causa = causa;
  }
}

const UI_VACIA = {
  alEmpezar() {}, alSalir() {}, alDisparar() {}, mensaje() {}, aviso() {}, dolor() {}, fase() {},
  actualizar() {}, fuera() {}, fin() {}, destruir() {},
};

/**
 * Abre la sesión y arranca el juego AR. Debe llamarse dentro de un toque del usuario (activación).
 * p: { xr, raiz, ui, crearVista(session, funciones) -> Promise<vista>, logica (opciones), hooks, dano, tocarDispara }
 * hooks: onFase, onColocar, onOleada, onDisparo(res), onKill(res), onDano(info), onMision(info), onFuera(si), onFin(resumen)
 * Devuelve { session, logica, funciones, disparar(opc), empezar(), terminar(), terminado: Promise<resumen> }.
 */
export async function abrirSesionAR(p) {
  const xr = p.xr;
  const ui = p.ui || UI_VACIA;
  const hooks = p.hooks || {};
  const llamar = (n, d) => { try { if (hooks[n]) hooks[n](d); } catch (e) { console.error('[AR] hook', n, e); } };

  let session;
  try {
    session = await xr.requestSession('immersive-ar', opcionesSesion(p.raiz));
    marcarXR(true); // sin flash del celular mientras dura la sesión AR
    try { session.addEventListener('end', () => marcarXR(false)); } catch (e) { /* simulada */ }
  } catch (e) {
    throw new ErrorAR(e && e.name === 'NotSupportedError' ? 'no-soportado' : 'rechazado', e);
  }

  let refSpace, viewerSpace, hitSource;
  try {
    refSpace = await session.requestReferenceSpace('local-floor');
    viewerSpace = await session.requestReferenceSpace('viewer');
    hitSource = await session.requestHitTestSource({ space: viewerSpace });
  } catch (e) {
    try { await session.end(); } catch (e2) { /* ya cerrada */ }
    throw new ErrorAR('rechazado', e);
  }

  const activas = Array.isArray(session.enabledFeatures) ? session.enabledFeatures : null;
  const tiene = (f) => (activas ? activas.includes(f) : true);
  const funciones = {
    anclas: tiene('anchors'),
    profundidad: tipoProfundidad(session),
    formatoProfundidad: session.depthDataFormat || null,
    overlay: !!session.domOverlayState || (activas ? activas.includes('dom-overlay') : false),
    planos: tiene('plane-detection'),
    luz: tiene('light-estimation') && typeof session.requestLightProbe === 'function',
  };

  let sonda = null;
  if (funciones.luz) {
    try { sonda = await session.requestLightProbe(); } catch (e) { funciones.luz = false; }
  }

  // ------------------------------------------------------------ lógica + eventos
  const anclas = new Map(); // id -> XRAnchor
  let ultimoHit = null;      // XRHitTestResult del último cuadro
  let ultimaPose = null;     // { pos, dir }
  let ultimaProf = 0;        // profundidad real en el centro (CPU)
  let terminada = false;
  let resolverFin;
  const terminado = new Promise((r) => { resolverFin = r; });
  let vista = null;

  const L = new LogicaAR(p.logica || {}, (tipo, d) => {
    if (tipo === 'fase') { ui.fase(d.fase); llamar('onFase', d); }
    else if (tipo === 'oleada') { ui.aviso(tx('oleada', { n: d.oleada }), 1800); llamar('onOleada', d); }
    else if (tipo === 'dano') { ui.dolor(); llamar('onDano', d); }
    else if (tipo === 'mision') { ui.aviso(tx('mision_' + d.tipo)); llamar('onMision', d); }
    else if (tipo === 'fuera' || tipo === 'dentro') { ui.fuera(tipo === 'fuera', L.o.radioSeguro); llamar('onFuera', tipo === 'fuera'); }
    else if (tipo === 'muyCerca') ui.aviso(tx('muyCerca'));
    else if (tipo === 'ocupado') ui.aviso(tx('ocupado'));
    else if (tipo === 'plano') llamar('onPlano', d);
    else if (tipo === 'fin') { ui.fin(d); llamar('onFin', d); }
    if (vista && vista.evento) vista.evento(tipo, d);
  });
  ui.fase(L.fase);

  if (p.crearVista) {
    try { vista = await p.crearVista(session, funciones); } catch (e) {
      try { await session.end(); } catch (e2) { /* ya cerrada */ }
      throw new ErrorAR('rechazado', e);
    }
  }
  if (!funciones.profundidad) ui.aviso(tx('sinProfundidad'), 3000);

  // ------------------------------------------------------------ acciones
  function colocar() {
    const c = L.tocar();
    if (!c) return null;
    llamar('onColocar', c);
    const hit = ultimoHit;
    if (funciones.anclas && hit && typeof hit.createAnchor === 'function') {
      hit.createAnchor().then((a) => {
        if (terminada) { try { a.delete(); } catch (e) { /* nada */ } return; }
        anclas.set(c.id, a);
      }).catch(() => { /* sin anclaje: queda la posición fija */ });
    }
    return c;
  }

  function disparar(opc = {}) {
    if (!ultimaPose) return null;
    const dano = opc.dano ?? (typeof p.dano === 'function' ? p.dano() : (p.dano ?? 1));
    const res = L.disparar(ultimaPose.pos, ultimaPose.dir, { dano, profundidadReal: funciones.profundidad === 'cpu' ? ultimaProf : 0 });
    if (!res) return null;
    if (vista && vista.impacto) vista.impacto(res);
    llamar('onDisparo', res);
    if (res.muerto) llamar('onKill', res);
    return res;
  }

  function empezar() {
    const ok = L.empezar();
    if (ok) ui.actualizar(L);
    return ok;
  }

  async function terminar() {
    if (terminada) return terminado;
    try { await session.end(); } catch (e) { limpiar(); }
    return terminado;
  }

  ui.alEmpezar(empezar);
  ui.alSalir(() => { terminar(); });
  ui.alDisparar(() => disparar());

  session.addEventListener('select', () => {
    if (L.fase === 'colocar') {
      // Sin DOM Overlay no se ven los botones: tocar la Puerta (o poner la última misión) empieza.
      if (!funciones.overlay && L.puerta && L.reticula && distPiso(L.reticula.pos, L.puerta.pos) < 0.6) { empezar(); return; }
      colocar();
      if (!funciones.overlay && L.misiones.length >= L.o.maxMisiones) empezar();
    } else if (L.fase === 'jugar' && p.tocarDispara !== false) disparar();
  });

  function limpiar() {
    if (terminada) return;
    terminada = true;
    try { if (hitSource) hitSource.cancel(); } catch (e) { /* nada */ }
    for (const a of anclas.values()) { try { a.delete(); } catch (e) { /* nada */ } }
    anclas.clear();
    try { if (vista && vista.destruir) vista.destruir(); } catch (e) { console.error('[AR] vista', e); }
    try { ui.destruir(); } catch (e) { /* nada */ }
    const r = L.resumen();
    llamar('onSalir', r);
    resolverFin(r);
  }
  session.addEventListener('end', limpiar);

  // ------------------------------------------------------------ cuadro a cuadro
  let tAnterior = null, tPlanos = -1e9;
  const planos = new Map(); // XRPlane -> { datos, cambio }
  let idPlano = 1;
  function leerPlanos(t, frame, camY) { // 4 veces por segundo: casi no cambian
    if (!funciones.planos || t - tPlanos < 250) return; tPlanos = t;
    let det = null; try { det = frame.detectedPlanes; } catch (e) { det = null; }
    if (!det || typeof det.forEach !== 'function') return; // Chrome viejo: el modo sigue solo con el piso
    for (const p of planos.keys()) if (!det.has(p)) planos.delete(p);
    det.forEach((p) => { const pose = frame.getPose(p.planeSpace, refSpace); if (!pose) return; const a = planos.get(p); planos.set(p, leerPlano(a ? a.id : idPlano++, p, pose.transform.matrix)); });
    L.ponerPlanos([...planos.values()], camY);
  }
  function paso(t, frame) {
    if (terminada) return;
    const dt = tAnterior === null ? 0 : Math.min(0.05, Math.max(0, (t - tAnterior) / 1000));
    tAnterior = t;

    const pose = frame.getViewerPose(refSpace);
    if (!pose) { ui.mensaje(tx('rastreo')); return; }
    const m = pose.transform.matrix;
    ultimaPose = { pos: posicionDe(m), dir: frenteDe(m) };

    // Piso bajo la mira.
    const hits = frame.getHitTestResults(hitSource);
    ultimoHit = hits && hits.length ? hits[0] : null;
    let hit = null;
    if (ultimoHit) {
      const hp = ultimoHit.getPose(refSpace);
      if (hp) hit = { pos: posicionDe(hp.transform.matrix), normal: ejeYDe(hp.transform.matrix) };
    }
    L.actualizarReticula(hit, ultimaPose.pos);
    leerPlanos(t, frame, ultimaPose.pos[1]);

    // Los anclajes se corrigen con el rastreo.
    for (const [id, a] of anclas) {
      if (frame.trackedAnchors && !frame.trackedAnchors.has(a)) continue;
      const ap = frame.getPose(a.anchorSpace, refSpace);
      if (ap) L.moverAncla(id, posicionDe(ap.transform.matrix));
    }

    // Profundidad en CPU: oclusión gruesa y balas que pegan en la pared.
    const view = pose.views && pose.views[0];
    if (funciones.profundidad === 'cpu' && view && typeof frame.getDepthInformation === 'function') {
      let depth = null;
      try { depth = frame.getDepthInformation(view); } catch (e) { depth = null; }
      ultimaProf = profundidadCentro(depth);
      if (depth) L.marcarOcultos((z) => z.estado !== 'morir' && zombiTapado(L.esferas(z), view, depth));
    }

    L.actualizar(dt, ultimaPose);

    let luz = null;
    if (sonda && typeof frame.getLightEstimate === 'function') {
      try { luz = frame.getLightEstimate(sonda); } catch (e) { luz = null; }
    }
    ui.actualizar(L);
    if (vista && vista.actualizar) vista.actualizar({ logica: L, frame, pose, refSpace, luz, dt, session });
  }

  if (vista && vista.iniciarBucle) vista.iniciarBucle(paso);
  else {
    const bucle = (t, frame) => { if (terminada) return; paso(t, frame); session.requestAnimationFrame(bucle); };
    session.requestAnimationFrame(bucle);
  }

  return { session, logica: L, funciones, disparar, empezar, terminar, colocar, terminado, paso };
}
