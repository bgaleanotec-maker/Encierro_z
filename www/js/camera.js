// Cámara trasera de fondo. Si no hay permiso o no existe, se usa el fondo de respaldo.
//   pidiendo: el permiso o la apertura está en curso (no empezar la partida todavía).
//   perdida:  la cámara estaba encendida y Android se la quitó al juego (llamada, otra app):
//             se vuelve a pedir al regresar (crecimiento/permisos.js > recuperar).
export const camara = { activa: false, intentada: false, error: '', pidiendo: false, perdida: false, stream: null };

let alPerder = null;
/** fn() se llama cuando la pista de video termina sin que el juego la haya apagado. */
export function alPerderCamara(fn) { alPerder = typeof fn === 'function' ? fn : null; }

function cuerpo() { try { return globalThis.document && globalThis.document.body; } catch (e) { return null; } }

export async function iniciarCamara(video) {
  if (camara.activa || camara.intentada) return camara.activa;
  camara.intentada = true;
  camara.pidiendo = true;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('sin-api');
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    video.muted = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('muted', '');
    video.srcObject = stream;
    await video.play().catch(() => {});
    camara.activa = true;
    camara.perdida = false;
    camara.error = '';
    camara.stream = stream;
    const b = cuerpo(); if (b) b.classList.add('con-camara');
    const pista = stream.getVideoTracks()[0];
    if (pista) pista.addEventListener('ended', () => {
      if (camara.stream !== stream) return; // la apagó el juego (detenerCamara): no es una pérdida
      camara.activa = false;
      camara.intentada = false; // se puede volver a pedir
      camara.perdida = true;
      camara.stream = null;
      const c = cuerpo(); if (c) c.classList.remove('con-camara');
      if (alPerder) { try { alPerder(); } catch (e) { console.error(e); } }
    });
  } catch (e) {
    camara.activa = false;
    camara.error = e && e.message === 'sin-api' ? 'sin-api' : (e && e.name) || 'error';
  } finally {
    camara.pidiendo = false;
  }
  return camara.activa;
}

/** Apaga la cámara (al volver al menú: ahorra batería). La próxima partida la vuelve a pedir. */
export function detenerCamara(video) {
  const s = camara.stream;
  if (!camara.activa && !s) return false;
  camara.stream = null;
  if (s) {
    const pistas = typeof s.getTracks === 'function' ? s.getTracks() : (typeof s.getVideoTracks === 'function' ? s.getVideoTracks() : []);
    for (const p of pistas) { try { if (p.stop) p.stop(); } catch (e) { /* nada */ } }
  }
  if (video) { try { video.srcObject = null; } catch (e) { /* nada */ } }
  camara.activa = false;
  camara.intentada = false;
  camara.perdida = false;
  const b = cuerpo(); if (b) b.classList.remove('con-camara');
  return true;
}

// Permite reintentar (por ejemplo desde Ajustes).
export function reiniciarIntento() { if (!camara.activa) { camara.intentada = false; camara.error = ''; } }
