// Enlace al modo AR desde la pantalla de título: el botón solo aparece si el navegador tiene WebXR AR
// (Chrome Android con ARCore, por HTTPS). En la app Capacitor (WebView) nunca aparece.
import { arSoportado, tx } from './index.js';

const b = document.getElementById('btnAR');
if (b) {
  b.textContent = tx('modoAR');
  arSoportado().then((si) => { if (si) b.hidden = false; });
}
