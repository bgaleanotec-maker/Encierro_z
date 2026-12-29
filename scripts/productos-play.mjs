// Escribe en docs/monetizacion.md las tablas de productos y precios para Play Console, a partir de
// www/js/cobro-config.js (el único lugar donde se cambian).   npm run cobro:lista
// Con --revisar no escribe: falla si el documento quedó desactualizado (lo corren las pruebas).
import { readFileSync, writeFileSync } from 'node:fs';
import { COBRO, FICHAS_PLAY, PRECIOS_PLAY_CONSOLE } from '../www/js/cobro-config.js';

const DOC = new URL('../docs/monetizacion.md', import.meta.url);
const INI = '<!-- productos:inicio (lo escribe npm run cobro:lista) -->', FIN = '<!-- productos:fin -->';
const activos = COBRO.productos.filter((p) => p.activo).sort((a, b) => a.orden - b.orden);
const unicos = activos.filter((p) => p.tipo !== 'suscripcion'), pase = activos.find((p) => p.tipo === 'suscripcion');
const cifra = (n) => (Number.isInteger(n) ? n.toLocaleString('es-CO') : n.toFixed(2).replace('.', ','));

const DURA = { P1M: '1 mes', P3M: '3 meses', P6M: '6 meses', P1Y: '1 año' };
export function tablas() {
  const f = FICHAS_PLAY[pase.id];
  const l = [
    `**Suscripción** \`${pase.id}\`, con un solo plan base: \`${pase.plan.id}\`, ${pase.plan.renovable ? 'de renovación automática' : '**prepago**'}, ${DURA[pase.plan.periodo] || pase.plan.periodo}, sin ofertas.`, '',
    '| | Español | Inglés |', '|---|---|---|',
    `| Nombre | ${f.es.nombre} | ${f.en.nombre} |`,
    ...f.es.beneficios.map((b, i) => `| Beneficio ${i + 1} | ${b} | ${f.en.beneficios[i]} |`), '',
    '**Productos únicos**, cada uno con una opción de compra «Comprar» (no «Alquilar»).', '',
    '| Identificador | Nombre ES | Nombre EN | Descripción ES | Descripción EN |', '|---|---|---|---|---|',
    ...unicos.map((p) => { const x = FICHAS_PLAY[p.id]; return `| \`${p.id}\` | ${x.es.nombre} | ${x.en.nombre} | ${x.es.descripcion} | ${x.en.descripcion} |`; }), '',
    '| País | Moneda | Pase | Munición y kit (cada uno) | Cada aspecto |', '|---|---|---:|---:|---:|',
    ...PRECIOS_PLAY_CONSOLE.map((x) => `| ${x.nombre}${x.porConfirmar ? ' (no abrir todavía)' : ''} | ${x.moneda} | ${cifra(x.pase)} | ${cifra(x.paquete)} | ${cifra(x.aspecto)} |`),
  ];
  return l.join('\n');
}

export function conTablas(md) {
  const a = md.indexOf(INI), b = md.indexOf(FIN);
  if (a < 0 || b < a) throw new Error('docs/monetizacion.md no tiene las marcas de productos');
  return md.slice(0, a + INI.length) + '\n' + tablas() + '\n' + md.slice(b);
}

if (process.argv[1] && process.argv[1].endsWith('productos-play.mjs')) {
  const md = readFileSync(DOC, 'utf8'), nuevo = conTablas(md);
  if (process.argv.includes('--revisar')) { if (md !== nuevo) { console.error('Desactualizado: corre npm run cobro:lista'); process.exit(1); } }
  else { writeFileSync(DOC, nuevo); console.log(tablas()); }
}
