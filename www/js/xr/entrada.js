// Enlace al modo AR desde la pantalla de título: el botón solo aparece si el navegador tiene WebXR AR
// (Chrome Android con ARCore, por HTTPS). En la app Capacitor (WebView) nunca aparece.
// Los módulos del AR (nueve archivos) se piden solo si el navegador trae WebXR: así no demoran la primera carga.
const b = document.getElementById('btnAR');
if (b && typeof navigator !== 'undefined' && navigator.xr) {
  import('./index.js').then(async ({ arSoportado, tx }) => {
    b.textContent = tx('modoAR');
    if (await arSoportado()) b.hidden = false;
  }).catch(() => { /* sin red: el botón no aparece */ });
}
