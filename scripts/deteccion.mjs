// Baja los archivos de la detección de personas (opcional, Guerra en el mismo cuarto) a www/vendor/deteccion/.
// No van en git ni deberían ir en el APK (pesan ~19 MB en disco, ~7,3 MB comprimidos): súbelos solo al sitio web.
//   node scripts/deteccion.mjs
// Fuentes (Apache-2.0): npm @mediapipe/tasks-vision y el modelo EfficientDet-Lite0 int8 de MediaPipe.
// Cada archivo se verifica con SHA-256; si no coincide, no se guarda.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const VERSION = '1.5.0';
const MODELO = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite';
const SHA = {
  'efficientdet_lite0.tflite': '0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb',
  'vision_bundle.mjs': '841243fae6e875aabc14ee1578edb8ca3eb718aaa2914685dedb9ad198a5e43e',
  'vision_wasm_internal.js': '67b4ad679449712b3711f2979a580f893980e05e6ccec74c89149094387ed8b4',
  'vision_wasm_internal.wasm': '19a52123f13011bc106556d5c40f5deda922e01220ebb9acca9b2c7292bd0122',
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
  copyFileSync(join(p, 'LICENSE'), join(destino, 'LICENSE-mediapipe.txt'));
  console.log('modelo EfficientDet-Lite0 int8…');
  const r = await fetch(MODELO);
  if (!r.ok) throw new Error(`modelo: HTTP ${r.status}`);
  guardar('efficientdet_lite0.tflite', Buffer.from(await r.arrayBuffer()));
  writeFileSync(join(destino, 'LEEME.txt'),
    'Detección de personas (opcional) de Encierro Z.\n' +
    `MediaPipe Tasks Vision ${VERSION} (Apache-2.0, ver LICENSE-mediapipe.txt) y EfficientDet-Lite0 int8 (Apache-2.0, Google).\n` +
    'Bajado con scripts/deteccion.mjs. No subir a git; publicar solo en el sitio web.\n');
  console.log(`Listo: ${destino}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
