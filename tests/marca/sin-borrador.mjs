// Falla si algo publicable (www/) contiene textos de borrador o datos pendientes de la política.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../www');
const malos = [/PENDIENTE/, /Borrador sin publicar/i, /\[correo de soporte pendiente\]/i];
const hallados = [];
(function recorrer(d) {
  for (const n of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, n.name);
    if (n.isDirectory()) { if (n.name !== 'vendor') recorrer(p); continue; }
    if (!/\.(html|js|css|json|webmanifest)$/.test(n.name)) continue;
    const t = fs.readFileSync(p, 'utf8');
    for (const r of malos) if (r.test(t)) hallados.push(`${path.relative(raiz, p)}: ${r}`);
  }
})(raiz);
assert.deepEqual(hallados, [], 'www/ tiene textos de borrador:\n' + hallados.join('\n'));
const cfg = fs.readFileSync(path.join(raiz, 'js/config.js'), 'utf8');
if (/politicaPublicada:\s*false/.test(cfg)) assert.ok(!fs.existsSync(path.join(raiz, 'privacidad.html')), 'la política está apagada pero www/privacidad.html existe');
console.log('✓ www sin borradores ni datos pendientes');
