// Web Worker de detección de personas (ver personas.js). Carga MediaPipe Tasks Vision desde
// vendor/deteccion/ (bajado con `node scripts/deteccion.mjs`), solo la clase "person".
// Worker clásico (no de módulo): así MediaPipe puede usar importScripts para su cargador de wasm.
// Recibe ImageBitmap reducidos; devuelve cajas en px de esa imagen. No guarda nada.
// Siempre en CPU (XNNPACK): el modelo es de enteros (int8) y con el delegado de GPU carga pero falla al analizar. Un
// fallo se avisa: callarlo se confunde con «no hay nadie» y el juego quedaba sin ver a la persona.
let detector = null, postura = null, archivos = null, vision = null, reloj = 0; // postura: el cuerpo por partes, un extra (personas.js)

// Nada sale del celular: aquí dentro solo se puede pedir al propio juego. (Otras versiones de MediaPipe mandan métricas
// de uso a Google; la que se usa no, y si algún día se cambia, tampoco podría.)
const propio = (u) => { try { return new URL(String(u && u.url || u), self.location.href).origin === self.location.origin; } catch (e) { return false; } };
const pedir = self.fetch;
self.fetch = (u, o) => (propio(u) ? pedir.call(self, u, o) : Promise.reject(new TypeError('fuera del juego')));
if (self.XMLHttpRequest) { const abrir = self.XMLHttpRequest.prototype.open; self.XMLHttpRequest.prototype.open = function (m, u, ...r) { if (!propio(u)) throw new TypeError('fuera del juego'); return abrir.call(this, m, u, ...r); }; }
if (self.navigator && self.navigator.sendBeacon) { try { self.navigator.sendBeacon = () => false; } catch (e) { /* no existe en los workers de hoy */ } }

self.onmessage = async (ev) => {
  const m = ev.data || {};
  if (m.cmd === 'cargar') {
    try {
      vision = await import(m.base + 'vision_bundle.mjs');
      archivos = await vision.FilesetResolver.forVisionTasks(m.base.replace(/\/$/, ''));
      detector = await vision.ObjectDetector.createFromOptions(archivos, {
        baseOptions: { modelAssetPath: m.base + 'efficientdet_lite0.tflite', delegate: 'CPU' },
        runningMode: 'IMAGE',
        scoreThreshold: m.umbral || 0.4,
        maxResults: 6,
        categoryAllowlist: ['person'],
      });
      self.postMessage({ listo: true });
    } catch (e) {
      self.postMessage({ error: String(e && e.message || e) });
    }
    return;
  }
  if (m.cmd === 'cuerpo') {
    try {
      if (!postura) {
        postura = await vision.PoseLandmarker.createFromOptions(archivos, {
          baseOptions: { modelAssetPath: m.base + 'pose_landmarker_lite.task', delegate: 'CPU' },
          runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
        });
      }
      self.postMessage({ cuerpo: true });
    } catch (e) { postura = null; self.postMessage({ cuerpo: false }); }
    return;
  }
  if (m.cmd === 'sinCuerpo') { try { if (postura) postura.close(); } catch (e) { /* nada */ } postura = null; return; }
  if (m.cmd === 'detectar') {
    let cajas = [], fallo = '', puntos = null, falloC = '';
    const t0 = performance.now();
    try {
      if (detector && m.img) {
        const r = detector.detect(m.img);
        cajas = (r.detections || []).map((d) => ({
          x: d.boundingBox.originX, y: d.boundingBox.originY, w: d.boundingBox.width, h: d.boundingBox.height,
          score: d.categories && d.categories[0] ? d.categories[0].score : 0,
        }));
      }
    } catch (e) { cajas = []; fallo = String(e && e.message || e).slice(0, 160); }
    if (m.img && m.img.close) m.img.close();
    const r = { id: m.id, cajas, fallo };
    if (m.rec) {
      const t1 = performance.now();
      try {
        if (m.olvida && postura) postura.detectForVideo(new ImageData(256, 256), reloj += 40); // nada a la vista: suelta lo que venía siguiendo mal
        const q = postura && postura.detectForVideo(m.rec, reloj += 40), l = q && q.landmarks && q.landmarks[0];
        if (l) { puntos = new Float32Array(99); l.forEach((p, i) => { puntos[i * 3] = p.x; puntos[i * 3 + 1] = p.y; puntos[i * 3 + 2] = p.visibility == null ? 1 : p.visibility; }); }
      } catch (e) { falloC = String(e && e.message || e).slice(0, 160); }
      if (m.rec.close) m.rec.close();
      Object.assign(r, { puntos, falloC, msD: t1 - t0, msC: performance.now() - t1 });
    }
    self.postMessage(r);
  }
};
