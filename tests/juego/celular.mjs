// Lo que Brian vio en su celular el 24 dic: que no vuelva.
// Uso: node tests/juego/celular.mjs
import fs from 'node:fs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const leer = (p) => fs.readFileSync(new URL('../../www/' + p, import.meta.url), 'utf8');
const combate = leer('css/combate.css');
const regla = (/\.btn-equipo > span \{([^}]*)\}/.exec(combate) || [])[1] || '';
ok(regla && !/(^|;)\s*background\s*:/.test(regla), 'botones de equipo: sin «background:» que borre el dibujo de vendas, botiquín, granada y bengala');
for (const ico of ['venda', 'botiquin', 'granada', 'bengala']) ok(new RegExp('\\.ico-' + ico + ' \\{ background-image:').test(combate), `ícono ${ico} con dibujo`);
const lobby = leer('js/lobby.js');
ok(/#mdOpciones[^{]*\{min-width:0/.test(lobby) && /minmax\(0,1fr\)/.test(lobby), 'formulario de sala: cabe en el ancho de un celular (min-width:0)');
const cal = leer('js/calibracion.js');
ok(!/base = t\('cal\.masAbajo'\)/.test(cal), 'marcar paredes: «Apunta más abajo» no se repite arriba');
const estilo = leer('css/style.css');
ok(/@media \(orientation: portrait\) \{\s*\.titulo h1 \{ white-space: nowrap/.test(estilo), 'título de pie en una línea');
ok(/\.crec-cam-aviso \{ width: max-content; \}/.test(estilo), 'aviso sin cámara a lo ancho, no encogido');
ok(/body\.perm-abierta #pTutorial \{ visibility: hidden; \}/.test(estilo) && /classList\.toggle\('perm-abierta'/.test(leer('js/crecimiento/permisos.js')), 'tarjeta de la cámara: el tutorial de debajo no asoma');
ok(/body\.en-titulo \.girar \{[^}]*right:/.test(estilo) && /toggle\('en-titulo'/.test(leer('js/screens.js')), 'menú de lado: «Gira el celular» en la esquina, no sobre Guerra');
ok(/\.ajustes\[open\] \.ajustes-cuerpo \{ background: #/.test(estilo), 'Ajustes con fondo sólido: no se lee el menú a través');
const pol = leer('css/poligono.css');
ok(/\.arma \.nv \{[^}]*right:/.test(pol), 'nivel del arma en la esquina, no encima del dibujo');
console.log(process.exitCode ? '\nFALLÓ' : '\nTODO BIEN');
