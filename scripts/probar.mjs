// Todas las pruebas de Node, una por una, con límite de tiempo y resumen. No necesita navegador ni npm install.
// Uso: npm run probar                 todas
//      npm run probar -- juego i18n   solo las que tengan alguna de esas palabras en la ruta
//      TOPE=300 npm run probar        segundos como máximo por archivo (120)   VER=1: la salida completa de cada una
// Termina con código 1 si algo falla. Las capturas van a una carpeta temporal (no ensucian docs/capturas).
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const TOPE = (+process.env.TOPE || 120) * 1000;
const filtros = process.argv.slice(2).filter((a) => !a.startsWith('--'));

// Lo que no es una prueba (piezas que usan otras, medidores y capturas) o necesita algo más.
const PIEZAS = /-worker\.mjs$|\/dom(-real)?\.mjs$|\/net\/escenario(-sala)?\.mjs$|pieza-falsa\.mjs$|\/ui\/css\.mjs$|\/fisica\/benchmark\.mjs$|\/rendimiento\/medir\.mjs$|\/capturas-armas\.mjs$|\/seguridad\/(invitado|jugar)-dist\.mjs$|node_modules/;
const faltaRed = !existsSync(join(RAIZ, 'server/node_modules')) || !existsSync(join(RAIZ, 'tests/net/node_modules'));
const OMITIR = {
  'tests/net/test-local.mjs': 'necesita un navegador (Chromium con Playwright)',
  'tests/net/puente.mjs': 'necesita el motor de Cloudflare (ver las primeras líneas del archivo)',
  'tests/net/salas-navegador.mjs': 'necesita un navegador y el motor de Cloudflare (ver las primeras líneas del archivo)',
  'tests/juego/capturas-navegador.mjs': 'necesita un navegador (Chromium con Playwright)',
};
const ARGS = { 'tests/net/test-node.mjs': ['--local'] };
const NOTA = { 'tests/net/test-node.mjs': faltaRed ? 'solo la parte local: la de PeerJS necesita instalar server/ y tests/net/' : 'solo la parte local; completa: node tests/net/test-node.mjs' };

function buscar(dir) {
  const l = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) l.push(...buscar(p)); else if (e.name.endsWith('.mjs')) l.push(p);
  }
  return l;
}
const todas = buscar(join(RAIZ, 'tests')).map((p) => relative(RAIZ, p).replace(/\\/g, '/')).sort()
  .filter((p) => !PIEZAS.test('/' + p)).filter((p) => !filtros.length || filtros.some((f) => p.includes(f)));

const lienzo = existsSync('/opt/node-tools/node_modules/@napi-rs/canvas');
function necesitaLienzo(p) { return /dom\.mjs|-worker\.mjs/.test(readFileSync(join(RAIZ, p), 'utf8')) && !/dom-real\.mjs/.test(readFileSync(join(RAIZ, p), 'utf8')); }

const out = mkdtempSync(join(tmpdir(), 'encierroz-capturas-'));
function correr(p) {
  return new Promise((res) => {
    const t0 = Date.now();
    const h = spawn(process.execPath, [join(RAIZ, p), ...(ARGS[p] || [])], { cwd: RAIZ, env: { ...process.env, OUT: out }, stdio: ['ignore', 'pipe', 'pipe'] });
    let s = '', vencio = false;
    const junta = (d) => { s += d; if (s.length > 400000) s = s.slice(-200000); };
    h.stdout.on('data', junta); h.stderr.on('data', junta);
    const reloj = setTimeout(() => { vencio = true; h.kill('SIGKILL'); }, TOPE);
    h.on('error', (e) => { clearTimeout(reloj); res({ ok: false, motivo: String(e), s, t: 0 }); });
    h.on('close', (cod, sig) => {
      clearTimeout(reloj);
      res({ ok: cod === 0, motivo: vencio ? `no terminó en ${TOPE / 1000} s` : cod === 0 ? '' : sig ? `la cortó el sistema (${sig})` : `código ${cod}`, s, t: (Date.now() - t0) / 1000 });
    });
  });
}

const malas = [], omitidas = [];
let bien = 0;
const inicio = Date.now();
for (const p of todas) {
  const porque = OMITIR[p] || (!lienzo && necesitaLienzo(p) ? 'falta @napi-rs/canvas en /opt/node-tools' : '');
  if (porque) { omitidas.push([p, porque]); console.log(`–  ${p}  (omitida: ${porque})`); continue; }
  const r = await correr(p);
  if (NOTA[p]) omitidas.push([p, NOTA[p]]);
  console.log(`${r.ok ? '✓' : '✗'}  ${p}  ${r.t.toFixed(1)} s${r.ok ? '' : '  ' + r.motivo}`);
  if (process.env.VER) console.log(r.s);
  if (r.ok) bien++;
  else {
    malas.push([p, r.motivo]);
    const lineas = r.s.trimEnd().split('\n'), rojas = lineas.some((l) => /✗|FALL/.test(l)) ? lineas.filter((l) => l.trim() && !/^\s*✓/.test(l)).slice(0, 16) : [];
    if (!process.env.VER) for (const l of rojas.length ? rojas : lineas.slice(-12)) console.log('     ' + l.slice(0, 400));
  }
}
rmSync(out, { recursive: true, force: true });

console.log(`\n${bien} bien, ${malas.length} con fallos, ${omitidas.length} omitidas o a medias, en ${((Date.now() - inicio) / 1000).toFixed(0)} s`);
for (const [p, m] of omitidas) console.log(`  –  ${p}: ${m}`);
for (const [p, m] of malas) console.log(`  ✗  ${p}: ${m}`);
if (!todas.length) { console.log('No hay pruebas con ese nombre.'); process.exit(1); }
process.exit(malas.length ? 1 : 0);
