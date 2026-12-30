#!/usr/bin/env node
// Arma dist/: el juego listo para publicar (sitio y app) a partir de www/, que no cambia.
//
//   npm run construir                     → dist/
//   node scripts/construir.mjs --mapas X  → además guarda en la carpeta X los mapas para leer errores (NO publicar)
//
// Qué hace: junta los ~60 archivos de JavaScript en pocos, sin comentarios y con nombres locales cortos; junta y
// reduce el CSS; reduce el HTML; copia el resto. Borra lo que solo es de desarrollo (www/js/entorno.js): la
// tienda de mentira, ?premium=1 y window.__juego.
// NO acorta nombres de propiedades ni textos: son los mensajes entre jugadores (la app y la web tienen que
// entenderse aunque sean de versiones distintas) y las claves de localStorage.
// Por qué no hay ofuscación pesada: docs/seguridad.md.
//
// Necesita esbuild (devDependencies). ESBUILD=/ruta/a/node_modules/esbuild usa una copia que ya tengas.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, copyFileSync, existsSync } from 'node:fs';
import { join, dirname, basename, resolve, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Lo mínimo que ya pedía el código (Object.fromEntries). Lo más nuevo, como «?.», se traduce para celulares viejos.
const OBJETIVO = ['chrome73'];

function cargarEsbuild() {
  const req = createRequire(import.meta.url);
  try { return req(process.env.ESBUILD || 'esbuild'); } catch (e) {
    throw new Error('Falta esbuild. En el proyecto: npm ci --ignore-scripts (o ESBUILD=/ruta/a/node_modules/esbuild)');
  }
}
function listar(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listar(join(dir, e.name)) : [join(dir, e.name)]));
}
const url = (p) => p.split(sep).join('/');

/** HTML sin comentarios ni sangrías. Deja un espacio donde había varios: no pega palabras. */
export function reducirHtml(s) {
  return s.replace(/<!--(?!\[if)[\s\S]*?-->/g, '')
    .split(/(<(?:script|style|pre|textarea)\b[\s\S]*?<\/(?:script|style|pre|textarea)>)/i)
    .map((x, i) => (i % 2 ? x : x.replace(/\s+/g, ' '))).join('').trim() + '\n';
}

// Script de módulo dentro del HTML → archivo. Con «await» suelto, el cuerpo va en una función (Chrome < 89).
function moduloEnLinea(codigo) {
  const imp = /^\s*import\s[^;]*?from\s*['"][^'"]+['"];?[ \t]*$/gm;
  return `${(codigo.match(imp) || []).join('\n')}\n(async () => {\n${codigo.replace(imp, '')}\n})().catch((e) => console.error(e));`;
}

// «var X = …» al comienzo de una línea → «const X = …», salvo los que se reasignan: esbuild avisa cuáles
// (assign-to-constant) y esos vuelven a var. Se repite hasta que no quede ningún aviso.
function reducir(esbuild, codigo, cola, op) {
  const vars = new Set();
  for (let i = 0; i < 9; i++) {
    const s = codigo.replace(/^var ([\w$]+) = /gm, (x, n) => (vars.has(n) ? x : `const ${n} = `));
    let t = null, malos;
    try { t = esbuild.transformSync(s + cola, op); malos = t.warnings.filter((w) => w.id === 'assign-to-constant'); } catch (e) { // con «= null» o un número no avisa: se niega
      malos = (e.errors || []).filter((w) => /^Cannot assign to "/.test(w.text)); if (!malos.length) throw e;
    }
    if (!malos.length) return t;
    for (const w of malos) vars.add((/"([^"]+)"/.exec(w.text) || [])[1]);
  }
  return esbuild.transformSync(codigo + cola, op); // no debería pasar: queda con var, que siempre funciona
}

/**
 * destino: carpeta de salida (se borra). pruebas: deja window.__juego para las pruebas automáticas.
 * mapas: carpeta para los mapas de fuente. Devuelve { archivos, sinUsar }.
 */
export async function construir({ www = join(RAIZ, 'www'), destino = join(RAIZ, 'dist'), pruebas = false, mapas = '' } = {}) {
  const esbuild = cargarEsbuild();
  www = resolve(www); destino = resolve(destino);
  if (www === destino || www.startsWith(destino + sep) || destino.startsWith(www + sep)) throw new Error('El destino no puede ser www/ ni estar dentro');
  if (existsSync(destino) && !existsSync(join(destino, '.construido')) && readdirSync(destino).length) throw new Error(`${destino} tiene archivos que no hizo este programa: no lo borro`);
  const { CONFIG } = await import('data:text/javascript;base64,' + readFileSync(join(www, 'js/config.js')).toString('base64'));
  if (CONFIG.tiendaSimulada === true) throw new Error('marca.json tiene tiendaSimulada: true. Es solo para demostraciones: quítalo antes de publicar');
  rmSync(destino, { recursive: true, force: true });
  mkdirSync(destino, { recursive: true });
  writeFileSync(join(destino, '.construido'), 'Hecho por scripts/construir.mjs. Se borra y se rehace: no editar aquí.\n');

  const todos = listar(www), usados = new Set();
  const poner = (rel, dato) => { const p = join(destino, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, dato); };
  const define = { __PUBLICADO__: 'true', __PRUEBAS__: String(!!pruebas) };
  const suelto = (f) => { // un archivo que se carga solo: script clásico o worker
    usados.add(f);
    const r = esbuild.transformSync(readFileSync(f, 'utf8'), { minify: true, target: OBJETIVO, legalComments: 'none', define, sourcefile: url(relative(www, f)), logLevel: 'silent' });
    return r.code;
  };

  // ---------------------------------------------------------------- entradas: los scripts de cada página
  const paginas = todos.filter((f) => dirname(f) === www && f.endsWith('.html'));
  const entradas = {}, enLinea = new Map(), pags = [];
  for (const f of paginas) {
    usados.add(f);
    // la lista de precarga de www/ (scripts/precarga.mjs) nombra archivos que aquí quedan juntos: más abajo va la propia
    const pag = { rel: basename(f), html: readFileSync(f, 'utf8').replace(/<link rel="modulepreload"[^>]*>\s*/g, ''), scripts: [] };
    pag.html = pag.html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (todo, attrs, cuerpo) => {
      const src = (/\bsrc="([^"]+)"/.exec(attrs) || [])[1], modulo = /type="module"/.test(attrs);
      if (src && /^(https?:)?\/\//.test(src)) return todo;
      if (src && !modulo) { poner(src, suelto(join(www, src))); return `<script src="${src}"></script>`; }
      if (!modulo) throw new Error(`${pag.rel}: script clásico dentro del HTML; pásalo a un archivo`);
      const nombre = src ? basename(src, '.js') : basename(f, '.html');
      if (src) entradas[nombre] = join(www, src);
      else { entradas[nombre] = `en-linea:${nombre}`; enLinea.set(entradas[nombre], moduloEnLinea(cuerpo)); }
      pag.scripts.push(nombre);
      return `<!--SCRIPT ${nombre}-->`.replace('<!--', '\u0001').replace('-->', '\u0002');
    });
    pags.push(pag);
  }

  const r = await esbuild.build({
    entryPoints: Object.entries(entradas).map(([out, en]) => ({ in: en, out })),
    absWorkingDir: www, outdir: join(destino, 'js'), entryNames: '[name]-[hash]', chunkNames: 'p-[hash]',
    bundle: true, splitting: true, format: 'esm', platform: 'browser', target: OBJETIVO, charset: 'utf8',
    legalComments: 'none', define, metafile: true, write: false, logLevel: 'silent',
    sourcemap: mapas ? 'external' : false,
    plugins: [{ name: 'en-linea', setup(b) {
      b.onResolve({ filter: /^en-linea:/ }, (a) => ({ path: a.path, namespace: 'en-linea' }));
      b.onLoad({ filter: /.*/, namespace: 'en-linea' }, (a) => ({ contents: enLinea.get(a.path), resolveDir: www, loader: 'js' }));
    } }],
  });
  // Segunda pasada, archivo por archivo: borra lo inalcanzable (la tienda de mentira, los atajos de desarrollo),
  // acorta nombres locales y devuelve los «const» de primer nivel que esbuild vuelve «var» al juntar. Sin eso el
  // juego construido corría más lento que www/: V8 no da por fijo el valor de una var (docs/seguridad.md).
  const mapaDe = new Map(r.outputFiles.filter((o) => o.path.endsWith('.map')).map((o) => [o.path.slice(0, -4), o]));
  for (const o of r.outputFiles.filter((x) => !x.path.endsWith('.map'))) {
    const m = mapaDe.get(o.path);
    const cola = (m ? `\n//# sourceMappingURL=data:application/json;base64,${Buffer.from(m.contents).toString('base64')}` : '');
    const t = reducir(esbuild, o.text, cola, { minify: true, format: 'esm', treeShaking: true, target: OBJETIVO, charset: 'utf8', legalComments: 'none', logOverride: { 'assign-to-constant': 'warning' }, logLimit: 0, sourcemap: m ? 'external' : false, sourcefile: basename(o.path), logLevel: 'silent' });
    poner(relative(destino, o.path), t.code);
    if (m) { mkdirSync(mapas, { recursive: true }); writeFileSync(join(mapas, basename(o.path) + '.map'), t.map); }
  }
  for (const f of Object.keys(r.metafile.inputs)) if (!f.startsWith('en-linea:')) usados.add(resolve(www, f));

  // Archivos que el código abre con new URL('…', import.meta.url): el código quedó en dist/js/, y la ruta se
  // cuenta desde ahí. Un worker queda en esa ruta; lo demás tiene que existir (se comprueba al final).
  const esperados = new Set();
  for (const f of [...usados].filter((x) => x.endsWith('.js') && x.startsWith(join(www, 'js')))) {
    for (const m of readFileSync(f, 'utf8').matchAll(/(new (?:Shared)?Worker\(\s*)?new URL\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url/g)) {
      const fuente = resolve(dirname(f), m[2]), sale = relative(destino, resolve(destino, 'js', m[2]));
      if (sale.startsWith('..')) throw new Error(`${relative(www, f)}: ${m[2]} sale de dist/ al juntar los archivos`);
      if (m[1]) poner(sale, suelto(fuente));
      esperados.add(sale);
    }
  }

  // ---------------------------------------------------------------- páginas
  const salidas = r.metafile.outputs, porEntrada = {};
  for (const [p, o] of Object.entries(salidas)) if (o.entryPoint) porEntrada[o.entryPoint] = p;
  const rutaDe = (p) => url(relative(destino, resolve(www, p)));
  const deEntrada = (n) => porEntrada[enLinea.has(entradas[n]) ? 'en-linea:' + entradas[n] : url(relative(www, entradas[n]))];
  const piezas = (p, vistos = new Set()) => { // lo que cada entrada necesita desde el principio
    for (const i of salidas[p].imports) if (i.kind === 'import-statement' && !i.external && !vistos.has(i.path)) { vistos.add(i.path); piezas(i.path, vistos); }
    return vistos;
  };
  for (const pag of pags) {
    const hojas = [...pag.html.matchAll(/<link rel="stylesheet" href="([^"]+)">\s*/g)].filter((m) => !/^(https?:)?\/\//.test(m[1]));
    if (hojas.length) {
      const fuentes = hojas.map((m) => join(www, m[1])), carpetas = new Set(fuentes.map((f) => dirname(f)));
      if (carpetas.size > 1) throw new Error(`${pag.rel}: las hojas de estilo deben estar en la misma carpeta`);
      const css = fuentes.map((f) => { usados.add(f); return readFileSync(f, 'utf8'); }).join('\n');
      const c = esbuild.transformSync(css, { loader: 'css', minify: true, target: OBJETIVO, legalComments: 'none', logLevel: 'silent' }).code;
      const sale = `${url(relative(www, [...carpetas][0]))}/${basename(pag.rel, '.html')}-${huella(c)}.css`;
      poner(sale, c);
      hojas.forEach((m, i) => { pag.html = pag.html.replace(m[0], i ? '' : `<link rel="stylesheet" href="${sale}">\n`); });
    }
    const previos = new Set();
    for (const n of pag.scripts) for (const p of piezas(deEntrada(n))) previos.add(rutaDe(p));
    pag.html = pag.html.replace('</head>', () => [...previos].map((p) => `<link rel="modulepreload" href="${p}">`).join('') + '</head>')
      .replace(/\u0001SCRIPT ([^\u0002]+)\u0002/g, (_, n) => `<script type="module" src="${rutaDe(deEntrada(n))}"></script>`);
    poner(pag.rel, reducirHtml(pag.html).replace(/<style>([\s\S]*?)<\/style>/g, (_, c) => `<style>${esbuild.transformSync(c, { loader: 'css', minify: true, target: OBJETIVO }).code.trim()}</style>`));
  }

  // ---------------------------------------------------------------- lo demás
  const licencias = [], sinUsar = [];
  for (const f of todos) {
    const rel = url(relative(www, f)), nombre = basename(f);
    if (usados.has(f)) continue;
    if (/^licen[cs]e/i.test(nombre)) { licencias.push([rel, readFileSync(f, 'utf8').trim()]); continue; }
    if (/\.(md|map|ts)$/i.test(nombre) || /^leeme/i.test(nombre) || nombre.startsWith('.')) continue;
    if (/\.css$/.test(nombre)) { sinUsar.push(rel); continue; }
    if (/\.m?js$/.test(nombre)) {
      if (rel.startsWith('vendor/')) poner(rel, readFileSync(f, 'utf8').replace(/\n?\/\/# sourceMappingURL=.*$/m, ''));
      else if (!rel.includes('/')) poner(rel, suelto(f)); // p. ej. un service worker en la raíz
      else sinUsar.push(rel);
      continue;
    }
    mkdirSync(dirname(join(destino, rel)), { recursive: true });
    copyFileSync(f, join(destino, rel));
  }
  // Las licencias de lo ajeno (MIT, Apache) obligan a acompañar el código con su aviso.
  poner('licencias.txt', `Este juego incluye código libre de terceros. Sus avisos de licencia:\n\n${licencias.map(([a, b]) => `== ${a}\n${b}\n`).join('\n')}`);
  for (const e of esperados) if (!existsSync(join(destino, e))) throw new Error(`Falta ${e} en la salida`);
  for (const p of pags) for (const m of readFileSync(join(destino, p.rel), 'utf8').matchAll(/(?:src|href)="(?![a-z]+:|\/\/|#)([^"?#]+)"/g)) {
    // La política de privacidad y las páginas propias pueden no existir todavía (politicaPublicada en marca.json).
    if (!existsSync(join(destino, m[1])) && existsSync(join(www, m[1]))) throw new Error(`${p.rel} pide ${m[1]} y no está en la salida`);
  }
  return { archivos: listar(destino).map((f) => url(relative(destino, f))).filter((f) => f !== '.construido').sort(), sinUsar, version: esbuild.version };
}
function huella(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36).toUpperCase(); }

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const i = process.argv.indexOf('--mapas');
  const destino = join(RAIZ, 'dist');
  try {
    const { archivos, sinUsar, version } = await construir({ destino, mapas: i > 0 ? resolve(process.argv[i + 1] || 'mapas') : '' });
    const gz = (f) => gzipSync(readFileSync(join(destino, f)), { level: 9 }).length;
    console.log(`✔ dist/ listo (esbuild ${version}): ${archivos.length} archivos`);
    for (const f of archivos.filter((x) => /\.(js|css|html)$/.test(x))) console.log(`  ${(gz(f) / 1024).toFixed(1).padStart(7)} KB  ${f}`);
    if (sinUsar.length) console.log(`  Sin usar en ninguna página (no se publican): ${sinUsar.join(', ')}`);
  } catch (e) { console.error(`✖ ${e.message}`); process.exit(1); }
}
