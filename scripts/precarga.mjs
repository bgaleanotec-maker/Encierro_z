#!/usr/bin/env node
// Escribe en www/index.html la lista <link rel="modulepreload"> con todos los módulos que main.js importa.
//
//   node scripts/precarga.mjs             → actualiza la lista (correrlo al agregar o quitar un import)
//   node scripts/precarga.mjs --comprobar → solo avisa si está desactualizada (lo hace tests/rendimiento/arranque.mjs)
//
// Por qué: el sitio publica www/ sin construir. Sin la lista, el navegador descubre los módulos por pisos (main.js pide
// 16, esos piden otros 40…) y cada piso es una ida y vuelta más a la red antes de poder jugar. Con la lista los pide
// todos juntos apenas lee la página. Si está vieja no se rompe nada: lo que falte se carga como antes.
// dist/ no la usa: scripts/construir.mjs la quita y pone la de los archivos que él arma.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const INI = '<!-- precarga: node scripts/precarga.mjs -->', FIN = '<!-- /precarga -->';

/** Lo que un módulo importa de una vez (sin los import() diferidos). */
export function importaciones(f) {
  const s = readFileSync(f, 'utf8'), L = [];
  for (const m of s.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"`;]*?from\s*['"](\.[^'"]+)['"]/g)) L.push(resolve(dirname(f), m[1]));
  for (const m of s.matchAll(/(?:^|\n)\s*import\s*['"](\.[^'"]+)['"]/g)) L.push(resolve(dirname(f), m[1]));
  return L;
}
/** Módulos por pisos: { entradas, pisos: [[archivos que se descubren en cada ida a la red], …] }. */
export function pisos(www = join(RAIZ, 'www'), html = readFileSync(join(www, 'index.html'), 'utf8')) {
  const entradas = [...html.matchAll(/<script type="module" src="([^"]+)"/g)].map((m) => join(www, m[1]));
  const vistos = new Set(entradas), P = [entradas];
  for (;;) {
    const s = [];
    for (const f of P[P.length - 1]) for (const g of importaciones(f)) if (!vistos.has(g)) { vistos.add(g); s.push(g); }
    if (!s.length) return P;
    P.push(s);
  }
}
const rel = (www, f) => relative(www, f).split(sep).join('/');
export function lista(www) { return pisos(www).slice(1).flat().map((f) => rel(www, f)).sort(); }
/** Lo que index.html precarga hoy. */
export function precargados(html) { return [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]); }

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const www = join(RAIZ, 'www'), p = join(www, 'index.html'), html = readFileSync(p, 'utf8'), L = lista(www);
  if (process.argv.includes('--comprobar')) {
    const bien = precargados(html).join() === L.join();
    console.log(bien ? `✔ precarga al día: ${L.length} módulos` : '✖ precarga desactualizada: corre node scripts/precarga.mjs');
    process.exit(bien ? 0 : 1);
  }
  const bloque = `${INI}\n${L.map((x) => `<link rel="modulepreload" href="${x}">`).join('\n')}\n${FIN}`;
  const i = html.indexOf(INI), j = html.indexOf(FIN);
  writeFileSync(p, i >= 0 && j > i ? html.slice(0, i) + bloque + html.slice(j + FIN.length) : html.replace('</head>', bloque + '\n</head>'));
  console.log(`✔ www/index.html precarga ${L.length} módulos`);
}
