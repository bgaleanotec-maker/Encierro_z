// Baja los archivos de la detección de personas (Guerra en el mismo cuarto) a www/vendor/deteccion/.
// Van en git, en el sitio y en la app: sin ellos el juego no sabe dónde está la persona real. El celular solo los
// descarga al entrar a una sala de Mismo cuarto. Este script los renueva y comprueba.
//   node scripts/deteccion.mjs
// Fuentes (Apache-2.0): npm @mediapipe/tasks-vision y los modelos EfficientDet-Lite0 int8 y BlazePose Lite de MediaPipe.
// Cada archivo se verifica con SHA-256; si no coincide, no se guarda.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// 0.10.21 a propósito: las versiones nuevas (1.5.0, vista el 27 dic 2026) le mandan a Google métricas de uso
// (odml.pa.googleapis.com) y piden el consentimiento del jugador. Esta no llama a nadie. Al cambiarla, la prueba
// tests/seguridad/deteccion.mjs lo vuelve a revisar.
const VERSION = '0.10.21';
const MODELO = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite';
// El cuerpo por partes (BlazePose Lite, float16)
const CUERPO = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const SHA = {
  'efficientdet_lite0.tflite': '0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb',
  'pose_landmarker_lite.task': '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
  'vision_bundle.mjs': '40f4123dfcd75cfa58add046919cc6f52fde66f009ff582997c09ba54c6ba27c',
  'vision_wasm_internal.js': '4a97e2520ba506c680ecd6ba6acfb146888afa0e2746d57f205352bc6ebb82eb',
  'vision_wasm_internal.wasm': 'f00ec4731faa23b3e714d00e88d4d10e2df5c0a427d3a2b4ae6e3526fdd14ef7',
};
const destino = new URL('../www/vendor/deteccion/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const sha = (b) => createHash('sha256').update(b).digest('hex');

function guardar(nombre, buf) {
  const h = sha(buf);
  if (h !== SHA[nombre]) throw new Error(`${nombre}: SHA-256 no coincide (${h})`);
  writeFileSync(join(destino, nombre), buf);
  console.log(`  ✓ ${nombre} (${(buf.length / 1e6).toFixed(1)} MB)`);
}

mkdirSync(destino, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'det-'));
try {
  console.log(`@mediapipe/tasks-vision@${VERSION}…`);
  execFileSync('npm', ['pack', `@mediapipe/tasks-vision@${VERSION}`, '--silent'], { cwd: tmp, stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32' });
  execFileSync('tar', ['xzf', `mediapipe-tasks-vision-${VERSION}.tgz`], { cwd: tmp });
  const p = join(tmp, 'package');
  guardar('vision_bundle.mjs', readFileSync(join(p, 'vision_bundle.mjs')));
  guardar('vision_wasm_internal.js', readFileSync(join(p, 'wasm', 'vision_wasm_internal.js')));
  guardar('vision_wasm_internal.wasm', readFileSync(join(p, 'wasm', 'vision_wasm_internal.wasm')));
  if (existsSync(join(p, 'LICENSE'))) copyFileSync(join(p, 'LICENSE'), join(destino, 'LICENSE-mediapipe.txt')); // si el paquete no la trae, vale la que ya está
  console.log('modelo EfficientDet-Lite0 int8…');
  const r = await fetch(MODELO);
  if (!r.ok) throw new Error(`modelo: HTTP ${r.status}`);
  guardar('efficientdet_lite0.tflite', Buffer.from(await r.arrayBuffer()));
  console.log('modelo BlazePose Lite…');
  const rc = await fetch(CUERPO);
  if (!rc.ok) throw new Error(`modelo del cuerpo: HTTP ${rc.status}`);
  guardar('pose_landmarker_lite.task', Buffer.from(await rc.arrayBuffer()));
  writeFileSync(join(destino, 'LEEME.txt'),
    'Detección de personas de Encierro Z (Guerra en el mismo cuarto). Todo pasa en el celular.\n' +
    `MediaPipe Tasks Vision ${VERSION} (Apache-2.0, ver LICENSE-mediapipe.txt), EfficientDet-Lite0 int8 y BlazePose Lite (Apache-2.0, Google).\n` +
    'Bajado con scripts/deteccion.mjs, que verifica cada archivo.\n');
  console.log(`Listo: ${destino}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
