// El juego construido (npm run construir): qué sale, qué no debe salir, y que arranca y se juega.
//   ESBUILD=/ruta/a/node_modules/esbuild node tests/seguridad/dist.mjs    (ESBUILD solo si no está instalado)
// Con --tiempo compara además el tiempo por cuadro de www/ y de lo construido.
import { mkdtempSync, readFileSync, writeFileSync, rmSync, cpSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { construir, reducirHtml } from '../../scripts/construir.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), WWW = join(AQUI, '../../www');
const tmp = mkdtempSync(join(tmpdir(), 'dist-'));
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const kb = (n) => (n / 1024).toFixed(0) + ' KB';
const jugar = (...a) => {
  const r = spawnSync(process.execPath, ['--no-warnings', '--expose-gc', join(AQUI, 'jugar-dist.mjs'), ...a], { encoding: 'utf8', timeout: 180000 });
  process.stdout.write(r.stdout); if (r.status) process.stdout.write(r.stderr.slice(0, 1500));
  return r;
};
try {
  const D = join(tmp, 'dist'), P = join(tmp, 'pruebas');
  const { archivos } = await construir({ destino: D });
  await construir({ destino: P, pruebas: true });
  const leer = (f) => readFileSync(join(D, f), 'utf8');
  const texto = archivos.filter((f) => /\.(js|mjs|css|html|json|webmanifest)$/.test(f)), codigo = texto.filter((f) => !f.startsWith('vendor/'));

  console.log('\n1. Qué sale');
  const busca = (lista, re) => lista.filter((f) => re.test(leer(f)));
  const nada = (lista, re, m) => { const l = busca(lista, re); ok(!l.length, m + (l.length ? ': ' + l.map((f) => `${f} «${re.exec(leer(f))[0].slice(0, 60)}»`).join(', ') : '')); };
  nada(texto, /sourceMappingURL|sourceURL=/, 'sin mapas de fuente');
  ok(!archivos.some((f) => /\.(map|md|ts)$|^\.(?!well-known\/)|node_modules|LEEME/i.test(f)), 'sin mapas ni notas entre los archivos');
  nada(codigo, /\b(TODO|FIXME|XXX|HACK)\b/, 'sin notas pendientes de desarrollo');
  // three.js trae comentarios suyos dentro del texto de sus sombreadores: no es código nuestro.
  nada(codigo.filter((f) => !/D_BlinnPhong/.test(leer(f))), /(^|[\s;{}])\/\/\s|\/\*(?!\*?\/)[^*]|<!--/, 'sin comentarios');
  // /home/web_user no es de nadie: es la carpeta inventada que arma dentro de la memoria el motor de MediaPipe (Emscripten).
  nada(texto, /\/home\/(?!web_user\b)|\/Users\/|\/mnt\/|[A-Z]:\\\\?Users/, 'sin rutas del computador');
  nada(texto, /AIza[\w-]{35}|gh[pousr]_\w{36}|github_pat_|AKIA[0-9A-Z]{16}|PRIVATE KEY|"private_key"|goog_\w{20}/, 'sin claves');
  nada(codigo, /__juego|premium=1|simulado:!0|__PUBLICADO__|__PRUEBAS__|_reiniciarParaPruebas/, 'sin atajos de desarrollo ni tienda de mentira');
  nada(codigo, /porConfirmar|PRECIOS_PLAY|FICHAS_PLAY/, 'sin la lista de precios sugeridos por país');
  const claves = new Set(); // lo guardado en el celular y los mensajes de red no pueden cambiar de nombre
  for (const f of readdirSync(join(WWW, 'js'), { recursive: true })) if (String(f).endsWith('.js')) for (const m of readFileSync(join(WWW, 'js', String(f)), 'utf8').matchAll(/'(sv\.[\w.]+\.v\d)'/g)) claves.add(m[1]);
  const junto = codigo.map(leer).join('\n');
  ok(claves.size >= 10 && [...claves].every((k) => junto.includes(`"${k}"`)), `las ${claves.size} claves de lo guardado en el celular siguen iguales`);
  ok(['zona-start', 'vfin', 'roster', 'crec', 'invulT'].every((k) => junto.includes(k)), 'los nombres de los mensajes entre jugadores no se acortan');
  const lic = leer('licencias.txt');
  ok(/three\.js authors/i.test(lic) && /Arase/.test(lic), 'acompañan las licencias del código ajeno');
  if (existsSync(join(WWW, 'vendor/three/gltf.min.js'))) ok(/Arseny Kapoulkine/.test(lic) && /Permission is hereby granted/.test(lic.slice(lic.indexOf('LICENSE-meshoptimizer'))), 'y la de meshoptimizer, que va dentro del lector de las armas 3D');
  for (const f of readdirSync(WWW, { recursive: true }).map(String)) if (/\.(png|webmanifest|json|webp|jpg|mp3|ogg|wasm|tflite)$/.test(f) && !existsSync(join(D, f))) ok(false, `falta copiar ${f}`);

  // Cada archivo que pide otro existe
  const faltan = [];
  for (const f of codigo) {
    const s = leer(f), desde = f.endsWith('.html') ? '.' : dirname(f);
    const pide = f.endsWith('.html') ? [...s.matchAll(/(?:src|href)="([^":#?]+)"/g)].map((m) => m[1]).filter((x) => x !== 'privacidad.html')
      : f.endsWith('.js') ? [...s.matchAll(/(?:from|import)\s*\(?\s*"(\.[^"]+)"|new URL\("(\.[^"]+)",import\.meta\.url/g)].map((m) => m[1] || m[2]) : [];
    for (const x of pide) if (!existsSync(join(D, desde, x))) faltan.push(`${f} → ${x}`);
  }
  ok(!faltan.length, 'todo lo que una página o archivo pide está' + (faltan.length ? ': ' + faltan.join(', ') : ''));

  console.log('\n2. Se niega a construir algo peligroso');
  const W2 = join(tmp, 'www2');
  cpSync(WWW, W2, { recursive: true });
  const cfg = readFileSync(join(W2, 'js/config.js'), 'utf8');
  writeFileSync(join(W2, 'js/config.js'), cfg.replace('peer: null', 'peer: null,\n  tiendaSimulada: true'));
  const falla = async (o) => { try { await construir(o); return ''; } catch (e) { return e.message; } };
  ok(/tiendaSimulada/.test(await falla({ www: W2, destino: join(tmp, 'd2') })), 'con la tienda de demostración encendida en marca.json');
  ok(/no lo borro/.test(await falla({ destino: AQUI })) && existsSync(join(AQUI, 'dist.mjs')), 'encima de una carpeta con otras cosas');
  writeFileSync(join(W2, 'js/config.js'), cfg);
  writeFileSync(join(W2, 'version.json'), '{"version":"1.0.0"}'); mkdirSync(join(W2, '.well-known')); writeFileSync(join(W2, '.well-known/assetlinks.json'), '[]'); writeFileSync(join(W2, 'sw.js'), '// comentario\nself.addEventListener("fetch", () => {});');
  const r2 = await construir({ www: W2, destino: join(tmp, 'd2') });
  ok(['version.json', 'sw.js', '.well-known/assetlinks.json'].every((f) => r2.archivos.includes(f)), 'los archivos nuevos en la raíz (version.json, service worker, assetlinks.json) se copian solos');
  ok(reducirHtml('<p>a  <b>b</b>\n c</p><!-- x --><script>a  b</script>') === '<p>a <b>b</b> c</p><script>a  b</script>\n', 'reducir el HTML no pega palabras ni toca scripts');

  console.log('\n3. Se juega');
  ok(jugar('publicado', D).status === 0, 'dist/ arranca y empieza una partida con los botones de la pantalla');
  ok(jugar('partida', P).status === 0, 'partida, tienda y sala en el juego construido');

  console.log('\n4. Peso (primera carga, gzip)');
  const gz = (f) => gzipSync(readFileSync(f), { level: 9 }).length;
  const ini = new Set(['index.html', ...[...leer('index.html').matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)].map((m) => m[1])]);
  const d = [...ini].reduce((s, f) => s + gz(join(D, f)), 0);
  const vistos = new Set();
  (function ver(f) { if (vistos.has(f)) return; vistos.add(f); const s = readFileSync(f, 'utf8'); for (const m of s.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"`;]*?from\s*['"](\.[^'"]+)['"]/g)) ver(join(dirname(f), m[1])); })(join(WWW, 'js/main.js'));
  const h = readFileSync(join(WWW, 'index.html'), 'utf8');
  const w = [...vistos, join(WWW, 'index.html'), join(WWW, 'js/depurar.js'), ...[...h.matchAll(/href="(css\/[^"]+)"/g)].map((m) => join(WWW, m[1]))];
  const a = w.reduce((s, f) => s + gz(f), 0);
  console.log(`  www/: ${kb(a)} en ${w.length} archivos · construido: ${kb(d)} en ${ini.size} archivos`);
  ok(d < a, 'pesa menos que sin construir');
  if (process.argv.includes('--tiempo')) { console.log('\n5. Tiempo por cuadro (solo el JavaScript, lienzo vacío)'); for (const [n, x] of [['www', WWW], ['construido', P], ['www', WWW], ['construido', P]]) { console.log('  ' + n); jugar('tiempo', x); } }
} finally { rmSync(tmp, { recursive: true, force: true }); }
