// Web Worker de detección de personas (ver personas.js). Carga MediaPipe Tasks Vision desde
// vendor/deteccion/ (bajado con `node scripts/deteccion.mjs`), solo la clase "person".
// Worker clásico (no de módulo): así MediaPipe puede usar importScripts para su cargador de wasm.
// Recibe ImageBitmap reducidos; devuelve cajas en px de esa imagen. No guarda nada.
let detector = null;

self.onmessage = async (ev) => {
  const m = ev.data || {};
  if (m.cmd === 'cargar') {
    try {
      const vision = await import(m.base + 'vision_bundle.mjs');
      const archivos = await vision.FilesetResolver.forVisionTasks(m.base.replace(/\/$/, ''));
      const opciones = (delegate) => ({
        baseOptions: { modelAssetPath: m.base + 'efficientdet_lite0.tflite', delegate },
        runningMode: 'IMAGE',
        scoreThreshold: m.umbral || 0.45,
        maxResults: 4,
        categoryAllowlist: ['person'],
      });
      try { detector = await vision.ObjectDetector.createFromOptions(archivos, opciones('GPU')); }
      catch (e) { detector = await vision.ObjectDetector.createFromOptions(archivos, opciones('CPU')); }
      self.postMessage({ listo: true });
    } catch (e) {
      self.postMessage({ error: String(e && e.message || e) });
    }
    return;
  }
  if (m.cmd === 'detectar') {
    let cajas = [];
    try {
      if (detector && m.img) {
        const r = detector.detect(m.img);
        cajas = (r.detections || []).map((d) => ({
          x: d.boundingBox.originX, y: d.boundingBox.originY, w: d.boundingBox.width, h: d.boundingBox.height,
          score: d.categories && d.categories[0] ? d.categories[0].score : 0,
        }));
      }
    } catch (e) { cajas = []; }
    if (m.img && m.img.close) m.img.close();
    self.postMessage({ id: m.id, cajas });
  }
};
