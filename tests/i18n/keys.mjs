// Prueba de idiomas: claves iguales en todos los idiomas, marcadores coherentes,
// claves usadas en el HTML y en el código existen, y cambiar a inglés cambia los textos sin recargar.
// Uso: node tests/i18n/keys.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { instalar, el, errores } from '../juego/dom.mjs';

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const marcas = (s) => new Set([...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]));

// ---------------------------------------------------------------- 1. claves por idioma
const { IDIOMAS } = await import(pathToFileURL(base + '/i18n/index.js').href);
const [ref, ...otros] = IDIOMAS;
const claves = Object.keys(ref.default);
console.log(`${ref.meta.code}: ${claves.length} claves`);
ok(IDIOMAS.every((m) => m.meta && m.meta.code && m.meta.nombre), 'cada idioma tiene meta { code, nombre }');
const archivos = readdirSync(base + '/i18n').filter((f) => /^[a-z]{2}(-[a-z]+)?\.js$/i.test(f)).map((f) => f.replace('.js', ''));
ok(archivos.every((c) => IDIOMAS.some((m) => m.meta.code === c)), `todos los archivos de www/i18n están registrados en index.js (${archivos.join(', ')})`);
for (const m of otros) {
  const k = Object.keys(m.default);
  const faltan = claves.filter((x) => !(x in m.default));
  const sobran = k.filter((x) => !(x in ref.default));
  ok(faltan.length === 0, `${m.meta.code}: no falta ninguna clave${faltan.length ? ' → faltan: ' + faltan.join(', ') : ''}`);
  ok(sobran.length === 0, `${m.meta.code}: no sobra ninguna clave${sobran.length ? ' → sobran: ' + sobran.join(', ') : ''}`);
  const malas = k.filter((x) => x in ref.default && [...marcas(m.default[x])].some((p) => !marcas(ref.default[x]).has(p) && p !== 'nombre'));
  ok(malas.length === 0, `${m.meta.code}: marcadores {…} válidos${malas.length ? ' → revisar: ' + malas.join(', ') : ''}`);
  const vacias = k.filter((x) => typeof m.default[x] !== 'string' || !m.default[x].trim());
  ok(vacias.length === 0, `${m.meta.code}: sin textos vacíos${vacias.length ? ' → ' + vacias.join(', ') : ''}`);
}

// ---------------------------------------------------------------- 2. claves usadas existen
const html = readFileSync(base + '/index.html', 'utf8');
const enHtml = [...html.matchAll(/data-i18n(?:-aria|-placeholder)?="([^"]+)"/g)].map((m) => m[1]);
const faltanHtml = enHtml.filter((k) => !(k in ref.default));
ok(enHtml.length > 0 && faltanHtml.length === 0, `index.html usa ${enHtml.length} claves y todas existen${faltanHtml.length ? ' → faltan: ' + faltanHtml.join(', ') : ''}`);
const PREF = new Set(claves.map((k) => k.split('.')[0]));
const usadas = new Set();
for (const f of readdirSync(base + '/js').filter((f) => f.endsWith('.js'))) {
  const src = readFileSync(`${base}/js/${f}`, 'utf8');
  for (const m of src.matchAll(/'([a-zA-Z]+\.[\w.-]*[\w-])'/g)) if (PREF.has(m[1].split('.')[0]) && !/\.(js|json|mjs)$/.test(m[1])) usadas.add(m[1]);
}
const faltanJs = [...usadas].filter((k) => !(k in ref.default));
ok(faltanJs.length === 0, `el código usa ${usadas.size} claves y todas existen${faltanJs.length ? ' → faltan: ' + faltanJs.join(', ') : ''}`);

// ---------------------------------------------------------------- 3. cambio de idioma en vivo
instalar({ W: 1280, H: 720, url: 'http://localhost:8080/' });
// Elementos con data-i18n* del HTML real, para probar applyDom.
const nodos = [];
for (const m of html.matchAll(/<(\w+)([^>]*\bdata-i18n[^>]*)>/g)) {
  const attrs = {};
  for (const a of m[2].matchAll(/([\w-]+)="([^"]*)"/g)) attrs[a[1]] = a[2];
  nodos.push({ tag: m[1], attrs, textContent: '', getAttribute(n) { return n in this.attrs ? this.attrs[n] : null; }, setAttribute(n, v) { this.attrs[n] = String(v); } });
}
const qsa = document.querySelectorAll.bind(document);
document.querySelectorAll = (sel) => {
  const m = /^\[(data-i18n(?:-aria|-placeholder)?)\]$/.exec(sel);
  return m ? nodos.filter((n) => m[1] in n.attrs) : qsa(sel);
};
const porId = (id) => nodos.find((n) => n.attrs.id === id);
const creados = [];
const ce = document.createElement.bind(document);
document.createElement = (t) => { const e = ce(t); creados.push(e); return e; };
// Ajustes pintados desde la posición 'desde' de 'creados' (cada repintado agrega filas nuevas).
const textoAjustes = (desde) => creados.slice(desde || 0).filter((e) => /^opcion( |$)/.test(e.className)).map((e) => e.innerHTML).join(' ');

await import(pathToFileURL(base + '/js/main.js').href);
const I = await import(pathToFileURL(base + '/js/i18n.js').href);
const { G } = globalThis.__juego;

ok(I.getLang() === 'es', `idioma inicial sin preferencia ni navigator.language: ${I.getLang()}`);
ok(porId('btnSolo').textContent === 'Jugar solo' && porId('btnCoop').textContent === 'Jugar con alguien', `título en español: "${porId('btnSolo').textContent}" / "${porId('btnCoop').textContent}"`);
const lemaEs = el('tituloLema').textContent;
const ajEs = textoAjustes();
const antesEn = creados.length;

I.setLang('en');
ok(I.getLang() === 'en' && document.documentElement.lang === 'en', `setLang('en') cambia <html lang>: ${document.documentElement.lang}`);
ok(porId('btnSolo').textContent === 'Play solo' && porId('btnCoop').textContent === 'Play with a friend', `título en inglés sin recargar: "${porId('btnSolo').textContent}" / "${porId('btnCoop').textContent}"`);
ok(el('tituloLema').textContent !== lemaEs && el('tituloLema').textContent.length > 0, `lema traducido: "${el('tituloLema').textContent}"`);
ok(el('tituloNombre').textContent === (await import(pathToFileURL(base + '/js/config.js').href)).CONFIG.nombre, `marca sin traducir: "${el('tituloNombre').textContent}"`);
const ajEn = textoAjustes(antesEn);
ok(ajEn !== ajEs && /Language/.test(ajEn) && /Sound/.test(ajEn), 'ajustes repintados en inglés con selector de idioma');
ok(porId('btnPausa').attrs['aria-label'] === 'Pause', `aria-label traducido: ${porId('btnPausa').attrs['aria-label']}`);
ok(nodos.find((n) => n.attrs['data-i18n-placeholder']).attrs.placeholder === 'Player', 'placeholder traducido');
ok(localStorage.getItem('sv.idioma.v1') === 'en', 'el idioma elegido queda guardado');
ok(I.t('juego.cabeza', { n: 150 }) === '+150 Headshot!' && I.t('clave.inexistente') === 'clave.inexistente', 't() con marcadores y clave faltante');
ok(G.inv[0].def.nombre === 'Pistol', `nombre de arma traducido: ${G.inv[0].def.nombre}`);

el('btnSolo').click();
ok(el('tutTitulo').textContent === 'Hold the phone like a gun' && el('tutPaso').textContent === '1 of 3', `tutorial en inglés: "${el('tutTitulo').textContent}" (${el('tutPaso').textContent})`);
I.setLang('es');
ok(el('tutTitulo').textContent === 'Sostén el celular como un arma' && el('tutPaso').textContent === '1 de 3', 'el tutorial abierto se repinta al volver a español');
I.setLang('en');
for (let i = 0; i < 3; i++) el('tutSiguiente').click();
ok(G.estado === 'juego' && el('oleadaTexto').textContent === 'Wave 1', `HUD en inglés: "${el('oleadaTexto').textContent}" · "${el('quedanTexto').textContent}" · ${el('armaNombre').textContent}`);
I.setLang('es');
ok(el('oleadaTexto').textContent === 'Oleada 1' && el('armaNombre').textContent === 'Pistola', `HUD repintado en español: "${el('oleadaTexto').textContent}" · ${el('armaNombre').textContent}`);
ok(porId('btnSolo').textContent === 'Jugar solo', 'volver a español deja el texto original');
ok(errores.length === 0, `sin errores (${errores.length})`);

// ---------------------------------------------------------------- 4. detección por navigator.language
const casos = [['en-US', 'en'], ['es-CO', 'es'], ['es', 'es'], ['fr-FR', 'en'], ['pt-BR', 'en']];
let n = 0;
for (const [nav, esperado] of casos) {
  localStorage.removeItem('sv.idioma.v1');
  Object.defineProperty(globalThis, 'navigator', { value: { language: nav }, configurable: true });
  const M = await import(pathToFileURL(base + '/js/i18n.js').href + '?caso=' + (n++));
  ok(M.getLang() === esperado, `navigator.language ${nav} → ${M.getLang()}`);
}
localStorage.setItem('sv.idioma.v1', 'es');
Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, configurable: true });
const M2 = await import(pathToFileURL(base + '/js/i18n.js').href + '?caso=guardado');
ok(M2.getLang() === 'es', 'la preferencia guardada gana sobre el idioma del celular');

// ---------------------------------------------------------------- 5. detección con navigator.languages (webviews)
// Webviews dentro de otras apps (WhatsApp, Facebook…) a veces ponen en-US primero aunque el teléfono tenga
// español más abajo en la lista. elegirIdioma(datos, zonaHoraria) es lo que usa el arranque.
const casosLista = [
  [{ languages: ['en-US', 'es-CO'], language: 'en-US' }, '', 'UTC', 'es', "['en-US','es-CO'] → es"],
  [{ languages: ['es-419'], language: 'es-419' }, '', 'UTC', 'es', 'es-419 (español latinoamericano) → es'],
  [{ language: 'en' }, '', 'UTC', 'en', "webview con solo 'en' → en"],
  [{ languages: ['en-US'], language: 'en-US' }, '', 'America/Bogota', 'en', "solo 'en' aunque esté en Bogotá → en (se respeta el inglés explícito)"],
  [{ language: 'en-US' }, 'es-CO', 'UTC', 'es', 'navigator dice en-US pero la región de Intl es es-CO → es'],
  [{}, '', 'UTC', 'es', 'sin ningún dato de idioma → es'],
  [{ languages: [], language: '' }, '', 'America/Lima', 'es', 'lista vacía → es'],
  [{ language: 'pt-BR' }, '', 'America/Sao_Paulo', 'en', 'pt-BR en Brasil → en (no hay portugués; Brasil no está en la lista de zonas hispanas)'],
  [{ language: 'fr-FR' }, '', 'America/Bogota', 'es', 'idioma que el juego no tiene, en Colombia → es'],
  [{ language: 'de-DE' }, '', 'Europe/Berlin', 'en', 'idioma que el juego no tiene, fuera de América Latina → en'],
];
for (const [nav, intl, zona, esperado, txt] of casosLista) {
  const r = I.elegirIdioma(I.idiomasDelEquipo(nav, intl), zona);
  ok(r === esperado, `${txt} (${r})`);
}
