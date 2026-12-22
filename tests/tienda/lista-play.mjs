// Imprime las tablas de productos de docs/monetizacion.md a partir de la configuración.
// Uso: node tests/tienda/lista-play.mjs
const imp = (f) => import(new URL(`../../www/js/tienda/${f}`, import.meta.url).href);
const { TIENDA } = await imp('config.js');
const { FICHAS, PAISES } = await imp('precios-sugeridos.js');
const TIPO = { pase: 'Suscripción, plan prepago', consumible: 'Producto único, comprar', permanente: 'Producto único, comprar' };
console.log('| Identificador | Tipo en Play Console | Nombre ES | Nombre EN |\n|---|---|---|---|');
for (const p of TIENDA.productos) { const f = FICHAS[p.id]; console.log(`| \`${p.id}\`${p.planBase ? ` + plan base \`${p.planBase}\`` : ''} | ${TIPO[p.tipo]}${p.meses ? ` de ${p.meses} meses` : ''} | ${f.es.nombre} | ${f.en.nombre} |`); }
console.log('\n| Identificador | Descripción ES | Descripción EN |\n|---|---|---|');
for (const p of TIENDA.productos) { const f = FICHAS[p.id]; console.log(`| \`${p.id}\` | ${f.es.descripcion} | ${f.en.descripcion} |`); }
const pase = FICHAS.pase_encierro;
console.log(`\nBeneficios del Pase (4, máximo 40 caracteres). ES: ${pase.es.beneficios.join(' · ')}. EN: ${pase.en.beneficios.join(' · ')}.`);
console.log('\n| País | Moneda | Pase | Munición y kit (cada uno) | Cada aspecto |\n|---|---|---:|---:|---:|');
const n = (v, P) => new Intl.NumberFormat('es-CO', { minimumFractionDigits: P.decimales, maximumFractionDigits: P.decimales }).format(v);
for (const P of PAISES) console.log(`| ${P.nombre} | ${P.moneda} | ${n(pase.precios[P.pais], P)} | ${n(FICHAS.municion_ilimitada.precios[P.pais], P)} | ${n(FICHAS.aspecto_pistola_oxido.precios[P.pais], P)} |`);
