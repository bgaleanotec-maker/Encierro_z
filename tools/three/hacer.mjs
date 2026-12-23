// Hace www/vendor/three/three.module.min.js con lo que pide entrada.js.
// Con three@0.178.0 y esbuild instalados fuera del repo: NODE_MODULES=/ruta/node_modules node tools/three/hacer.mjs
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { join } from 'node:path';
const M = process.env.NODE_MODULES, aqui = fileURLToPath(new URL('.', import.meta.url)), esbuild = createRequire(join(M, 'x.js'))('esbuild');
// como el empaquetado oficial de three: los sombreadores van sin comentarios ni renglones vacíos
const glsl = { name: 'glsl', setup(b) { b.onLoad({ filter: /three[\\/]src[\\/].*\.js$/ }, (a) => ({ loader: 'js', contents: readFileSync(a.path, 'utf8').replace(/\/\* glsl \*\/`([\s\S]*?)`/g, (_, p) => JSON.stringify(p.trim().replace(/\r/g, '').replace(/[ \t]*\/\/.*\n/g, '\n').replace(/[ \t]*\/\*[\s\S]*?\*\//g, '').replace(/\n[ \t]+/g, '\n').replace(/\n{2,}/g, '\n'))) })); } };
await esbuild.build({ entryPoints: [aqui + 'entrada.js'], nodePaths: [M], bundle: true, minify: true, format: 'esm', target: 'es2020', legalComments: 'none', plugins: [glsl], outfile: aqui + '../../www/vendor/three/three.module.min.js',
  banner: { js: '/* three.js r178, MIT, Copyright 2010-2025 three.js authors. Solo las partes que usa el juego (tools/three). */' } });
