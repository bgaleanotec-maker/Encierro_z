#!/usr/bin/env node
// Propaga marca.json (ÚNICA fuente de nombre, id y colores) al resto del proyecto.
// Uso: npm run marca      (idempotente: correrlo dos veces no cambia nada)
//
// Escribe:
//   www/js/config.js                     export const CONFIG = {...} (+ claves extra existentes, p. ej. peer)
//   www/manifest.webmanifest             nombre, colores e íconos de la PWA
//   www/version.json                     versión publicada y versión mínima (www/js/version.js)
//   www/.well-known/assetlinks.json      solo si hay huellasFirma (enlaces de invitación que abren la app)
//   capacitor.config.json                appId, appName, webDir
//   android/app/src/main/res/values/strings.xml       app_name, title_activity_main, package_name, custom_url_scheme
//   android/app/src/main/res/values/marca_colors.xml  colores de tema y splash
//   android/app/src/main/res/values/ic_launcher_background.xml
//   android/app/build.gradle             applicationId, versionCode, versionName, hostEnlaces
//   docs/**/*.tpl.md                     -> docs/**/*.md con {{clave}} reemplazado
//   www/privacidad.html                  política de privacidad pública (desde docs/play-store/privacidad.html)
//
// El namespace/paquete Java de Android NO cambia (co.cumpliasoft.survivor): es interno.
// Lo que Play usa como identidad es applicationId.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const r = (...p) => path.join(RAIZ, ...p);
const cambios = [];

function escribir(rel, contenido) {
  const ruta = r(rel);
  const previo = fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf8') : null;
  if (previo === contenido) return;
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, contenido);
  cambios.push(rel);
}

function fallar(msg) {
  console.error(`✖ marca.json: ${msg}`);
  process.exit(1);
}

// ---------- 1. Leer y validar ----------
const marca = JSON.parse(fs.readFileSync(r('marca.json'), 'utf8'));
for (const k of ['nombre', 'nombreCorto', 'appId', 'version', 'versionCode', 'colorPrimario', 'colorFondo']) {
  if (marca[k] === undefined || marca[k] === '') fallar(`falta "${k}"`);
}
if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(marca.appId)) {
  fallar(`appId "${marca.appId}" inválido. Use minúsculas, números y _ separados por puntos (ej. co.cumpliasoft.mijuego).`);
}
if (!Number.isInteger(marca.versionCode) || marca.versionCode < 1) fallar('versionCode debe ser entero >= 1 y subir en cada publicación');
if (!/^\d+\.\d+\.\d+$/.test(String(marca.version))) fallar('version debe ser tipo 1.0.0');
for (const k of ['colorPrimario', 'colorFondo']) {
  if (!/^#[0-9a-fA-F]{6}$/.test(marca[k])) fallar(`${k} debe ser #RRGGBB`);
}
if (marca.nombreCorto.length > 12) {
  console.warn(`⚠ nombreCorto "${marca.nombreCorto}" tiene ${marca.nombreCorto.length} caracteres; el launcher lo puede cortar (ideal <= 12).`);
}
if (marca.nombre.length > 30) fallar('nombre supera 30 caracteres (límite de título en Google Play)');
// playStoreUrl: ficha de la app en Google Play. Vacío = aún no publicada: los botones de descarga dicen
// "Muy pronto en Google Play" en vez de llevar a una página de error. Al publicar, poner
// https://play.google.com/store/apps/details?id=<appId> y correr `npm run marca`.
if (marca.playStoreUrl === undefined) marca.playStoreUrl = '';
// politicaPublicada: interruptor único de la política de privacidad pública. false = no se copia a www/ ni se enlaza.
if (marca.politicaPublicada === undefined) marca.politicaPublicada = false;
if (typeof marca.politicaPublicada !== 'boolean') fallar('politicaPublicada debe ser true o false');
if (typeof marca.playStoreUrl !== 'string' || (marca.playStoreUrl && !/^https:\/\/play\.google\.com\//.test(marca.playStoreUrl))) {
  fallar('playStoreUrl debe ser "" (muy pronto) o https://play.google.com/store/apps/details?id=...');
}

// versionMinima: las apps con versionCode menor quedan obligadas a actualizar. 1 = no bloquea a nadie.
// Subirla solo cuando la versión nueva YA se pueda descargar en Google Play (docs/version-minima.md).
if (marca.versionMinima === undefined) marca.versionMinima = 1;
if (!Number.isInteger(marca.versionMinima) || marca.versionMinima < 1) fallar('versionMinima debe ser entero >= 1 (1 = no bloquea a nadie)');
if (marca.versionMinima > marca.versionCode) fallar('versionMinima no puede ser mayor que versionCode: dejaría a todos sin poder jugar');
if (!marca.playStoreUrl) console.warn('⚠ playStoreUrl está vacío: una app compilada así NUNCA podrá pedir que la actualicen. Ponlo antes del AAB de producción.');
// huellasFirma: SHA-256 de la llave de firma de Google Play y de la de subida (docs/enlaces-app.md). Vacío = no se publica.
if (marca.huellasFirma === undefined) marca.huellasFirma = [];
if (!Array.isArray(marca.huellasFirma) || marca.huellasFirma.some((h) => !/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(h))) {
  fallar('huellasFirma debe ser una lista de huellas SHA-256 en mayúsculas, tipo "AB:CD:…" (32 pares)');
}
let hostEnlaces = '';
try { hostEnlaces = new URL(marca.webUrl).hostname; } catch (e) { fallar('webUrl debe ser una dirección https://…'); }
// Datos de publicación que el juego no usa: no van en config.js.
const FUERA_DEL_JUEGO = ['versionMinima', 'huellasFirma'];

// ---------- 2. www/js/config.js ----------
async function configJs() {
  const rel = 'www/js/config.js';
  const ruta = r(rel);
  const extras = []; // [clave, valor, comentarios]
  if (fs.existsSync(ruta)) {
    const texto = fs.readFileSync(ruta, 'utf8');
    let actual = {};
    try {
      // Evalúa el módulo actual (como ES module) para leer sus valores.
      const url = 'data:text/javascript;base64,' + Buffer.from(texto).toString('base64');
      actual = (await import(url)).CONFIG || {};
    } catch (e) {
      console.warn(`⚠ no se pudo leer ${rel} (${e.message}); se regenera solo con marca.json`);
    }
    const lineas = texto.split('\n');
    for (const clave of Object.keys(actual)) {
      if (clave in marca) continue;
      // Conserva los comentarios // que estén justo encima de la clave.
      const i = lineas.findIndex((l) => new RegExp(`^\\s*${clave}\\s*:`).test(l));
      const comentarios = [];
      for (let j = i - 1; i > 0 && j >= 0 && /^\s*\/\//.test(lineas[j]); j--) comentarios.unshift(lineas[j].trim());
      extras.push([clave, actual[clave], comentarios]);
    }
  }
  if (!extras.some(([k]) => k === 'peer')) {
    extras.push(['peer', null, ['// Servidor de señalización PeerJS. null = servidor público gratuito de PeerJS.']]);
  }
  const filas = [];
  for (const [k, v] of Object.entries(marca)) if (!FUERA_DEL_JUEGO.includes(k)) filas.push({ com: [], txt: `${k}: ${JSON.stringify(v)}` });
  for (const [k, v, com] of extras) filas.push({ com, txt: `${k}: ${JSON.stringify(v) ?? 'null'}` });
  const cuerpo = filas
    .map((f, i) => [...f.com.map((c) => '  ' + c), '  ' + f.txt + (i < filas.length - 1 ? ',' : '')].join('\n'))
    .join('\n');
  escribir(
    rel,
    `// GENERADO desde marca.json con \`npm run marca\`. No editar a mano: cambia marca.json.\nexport const CONFIG = {\n${cuerpo}\n};\n`
  );
}
await configJs();

// ---------- 3. www/manifest.webmanifest ----------
escribir(
  'www/manifest.webmanifest',
  JSON.stringify(
    {
      name: marca.nombre,
      short_name: marca.nombreCorto,
      description: marca.lema || '',
      id: './',
      start_url: './',
      scope: './',
      display: 'fullscreen',
      orientation: 'any', // la elige el jugador (vertical por defecto): www/js/orientacion.js
      background_color: marca.colorFondo,
      theme_color: marca.colorFondo,
      lang: 'es',
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2
  ) + '\n'
);

// ---------- 3b. www/version.json y enlaces de la app ----------
escribir('www/version.json', JSON.stringify({ versionCode: marca.versionCode, version: String(marca.version), versionMinima: marca.versionMinima }, null, 2) + '\n');
if (marca.huellasFirma.length) {
  escribir('www/.well-known/assetlinks.json', JSON.stringify([{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: marca.appId, sha256_cert_fingerprints: marca.huellasFirma },
  }], null, 2) + '\n');
} else if (fs.existsSync(r('www/.well-known/assetlinks.json'))) {
  fs.rmSync(r('www/.well-known/assetlinks.json'));
  cambios.push('www/.well-known/assetlinks.json (retirado: huellasFirma vacío)');
}

// ---------- 4. capacitor.config.json ----------
{
  const rel = 'capacitor.config.json';
  const previo = fs.existsSync(r(rel)) ? JSON.parse(fs.readFileSync(r(rel), 'utf8')) : {};
  const cap = {
    ...previo,
    appId: marca.appId,
    appName: marca.nombre,
    webDir: 'dist', // lo arma `npm run construir` desde www/ (compacto y sin comentarios)
    android: {
      ...(previo.android || {}),
      backgroundColor: marca.colorFondo,
      adjustMarginsForEdgeToEdge: 'disable',
      // El diseño usa 'inset' (Chrome 87) y el código, '?.' (Chrome 80). Con un WebView más viejo se abre
      // www/actualiza.html en vez de una pantalla negra o desacomodada.
      minWebViewVersion: 87,
    },
    server: { ...(previo.server || {}), errorPath: 'actualiza.html' },
  };
  escribir(rel, JSON.stringify(cap, null, 2) + '\n');
}

// ---------- 5. Android ----------
const xmlEsc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/@/g, '\\@')
    .replace(/\?/g, '\\?');

if (!fs.existsSync(r('android'))) {
  console.warn('⚠ no existe android/; corre `npx cap add android` y luego `npm run marca`.');
} else {
  const RES = 'android/app/src/main/res/values';
  escribir(
    `${RES}/strings.xml`,
    `<?xml version='1.0' encoding='utf-8'?>
<!-- GENERADO desde marca.json con \`npm run marca\`. No editar a mano. -->
<resources>
    <string name="app_name">${xmlEsc(marca.nombreCorto)}</string>
    <string name="title_activity_main">${xmlEsc(marca.nombre)}</string>
    <string name="package_name">${marca.appId}</string>
    <string name="custom_url_scheme">${marca.appId}</string>
</resources>
`
  );
  escribir(
    `${RES}/marca_colors.xml`,
    `<?xml version="1.0" encoding="utf-8"?>
<!-- GENERADO desde marca.json con \`npm run marca\`. No editar a mano. -->
<resources>
    <color name="marca_primario">${marca.colorPrimario}</color>
    <color name="marca_fondo">${marca.colorFondo}</color>
</resources>
`
  );
  escribir(
    `${RES}/ic_launcher_background.xml`,
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${marca.colorFondo}</color>
</resources>
`
  );

  const relGradle = 'android/app/build.gradle';
  let g = fs.readFileSync(r(relGradle), 'utf8');
  const reemplazos = [
    [/applicationId\s+"[^"]*"/, `applicationId "${marca.appId}"`],
    [/versionCode\s+\d+/, `versionCode ${marca.versionCode}`],
    [/versionName\s+"[^"]*"/, `versionName "${marca.version}"`],
    [/hostEnlaces:\s*"[^"]*"/, `hostEnlaces: "${hostEnlaces}"`],
  ];
  for (const [re, val] of reemplazos) {
    if (!re.test(g)) fallar(`no encontré ${re} en ${relGradle}`);
    g = g.replace(re, val);
  }
  escribir(relGradle, g);
}

// ---------- 6. Plantillas de docs: docs/**/X.tpl.md -> docs/**/X.md ----------
function recorrer(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? recorrer(p) : [p];
  });
}
for (const ruta of recorrer(r('docs')).filter((p) => /\.tpl\.[a-z]+$/.test(p))) {
  const texto = fs.readFileSync(ruta, 'utf8').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (k in marca ? String(marca[k]) : m));
  escribir(path.relative(RAIZ, ruta.replace(/\.tpl(\.[a-z]+)$/, '$1')), texto);
}

// ---------- 7. Política de privacidad pública: docs/play-store/privacidad.html -> www/privacidad.html ----------
// Se publica con el sitio (https://<webUrl>/privacidad.html) y el juego la enlaza en Ajustes, la tienda y la
// presentación. El correo sale de marca.json > correoSoporte; si todavía es de ejemplo (.example) queda
// visible "[correo de soporte pendiente]" para que no se publique un correo falso.
{
  const origen = r('docs/play-store/privacidad.html');
  const destino = r('www/privacidad.html');
  if (!marca.politicaPublicada) {
    if (fs.existsSync(destino)) { fs.rmSync(destino); cambios.push('www/privacidad.html (retirada: politicaPublicada=false)'); }
  } else if (fs.existsSync(origen)) {
    const correo = String(marca.correoSoporte || '').trim();
    const real = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(correo) && !/\.example$/i.test(correo);
    const html = fs.readFileSync(origen, 'utf8')
      .replace(/<a href="mailto:\[PENDIENTE: correo de soporte\]">\[PENDIENTE: correo de soporte\]<\/a>/g,
        real ? `<a href="mailto:${correo}">${correo}</a>` : '<strong>[correo de soporte pendiente]</strong>')
      .replace(/\[PENDIENTE: correo de soporte\]/g, real ? correo : '[correo de soporte pendiente]')
      .replace('<main>', '<main>\n<p><a href="./">← Volver al juego / Back to the game</a></p>');
    if (/PENDIENTE|Borrador sin publicar|\[correo de soporte pendiente\]/i.test(html)) fallar('la política aún tiene datos pendientes o dice borrador: complétala antes de poner politicaPublicada=true');
    escribir('www/privacidad.html', html.replace(/^(<!DOCTYPE html>\n?)/i, '$1<!-- GENERADO desde docs/play-store/privacidad.html con `npm run marca`. No editar a mano. -->\n'));
  }
}

console.log(
  `✔ marca "${marca.nombre}" (${marca.appId} v${marca.version}/${marca.versionCode}) ` +
    (cambios.length ? `→ actualizados:\n  - ${cambios.join('\n  - ')}` : '→ todo ya estaba al día')
);
