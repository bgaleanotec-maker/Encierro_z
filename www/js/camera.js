// Cámara trasera de fondo. Si no hay permiso o no existe, se usa el fondo de respaldo.
export const camara = { activa: false, intentada: false, error: '' };

export async function iniciarCamara(video) {
  if (camara.activa || camara.intentada) return camara.activa;
  camara.intentada = true;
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
    document.body.classList.add('con-camara');
    const pista = stream.getVideoTracks()[0];
    if (pista) pista.addEventListener('ended', () => {
      camara.activa = false;
      document.body.classList.remove('con-camara');
    });
  } catch (e) {
    camara.activa = false;
    camara.error = (e && e.name) || 'error';
  }
  return camara.activa;
}

// Permite reintentar (por ejemplo desde Ajustes).
export function reiniciarIntento() { if (!camara.activa) camara.intentada = false; }
