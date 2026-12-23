// El cambio de una línea: copia www/ con proveedor: 'play' y abre el juego como app de Android con la pieza de
// cobro falsa. Comprueba precios de Google Play, compra, Pase de un solo pago y botón para sumar 3 meses.
// Uso: node tests/tienda/ui-app.mjs
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { instalar, errores } from '../juego/dom.mjs';
import { crearPieza } from './pieza-falsa.mjs';

const base = mkdtempSync(join(tmpdir(), 'encierro-'));
process.on('exit', () => rmSync(base, { recursive: true, force: true }));
cpSync(new URL('../../www', import.meta.url).pathname, base, { recursive: true });
const cfg = join(base, 'js/cobro-config.js'), antes = readFileSync(cfg, 'utf8');
const nuevo = antes.replace("proveedor: 'simulado',", "proveedor: 'play',");
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
ok(nuevo !== antes, 'basta cambiar una línea de cobro-config.js');
writeFileSync(cfg, nuevo);

instalar({ W: 412, H: 915, url: 'https://localhost/' });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });
const g = crearPieza();
globalThis.Capacitor = window.Capacitor = { isNativePlatform: () => true, Plugins: { NativePurchases: g.pieza } };
const tick = () => new Promise((r) => setTimeout(r, 5));
await import(pathToFileURL(base + '/js/main.js').href);
const TU = await import(pathToFileURL(base + '/js/tienda-ui.js').href);
const C = await import(pathToFileURL(base + '/js/cuenta.js').href);
for (let i = 0; i < 20; i++) await tick();

const { cuerpo } = TU._capas();
TU.abrir();
await tick(); await tick();
ok(TU._estado().prov === 'play', `la app usa Google Play (${TU._estado().prov})`);
ok(/S\/ 12\.90/.test(cuerpo.innerHTML) && !/Precio de referencia|Modo demostración|abre pronto/.test(cuerpo.innerHTML), 'precio de Google Play, sin textos de demostración');
await TU._comprar('pase_encierro');
ok(C.isPremium() && g.confirmados.length === 1, 'compra el Pase y lo confirma sin servidor');
ok(/Pase activo\. En Google Play ves hasta qué día/.test(cuerpo.innerHTML), 'sin servidor no inventa la fecha: manda a Google Play');
ok(/Sumar 3 meses/.test(cuerpo.innerHTML) && /Ver mi Pase en Google Play/.test(cuerpo.innerHTML), 'ofrece sumar 3 meses y ver el Pase');
g.resultado = 'cancelar';
await TU._comprar('aspecto_oro');
ok(/no se completó\. Si no pagaste, no se cobró nada/.test(TU._estado().mensaje), 'compra cancelada: lo dice claro');
g.resultado = 'pendiente';
await TU._comprar('kit_supervivencia');
ok(/en proceso/.test(TU._estado().mensaje) && !C.consumibles().kit, 'pago en proceso: avisa y no entrega');
ok(errores.length === 0, `sin errores (${errores.length})`);
process.exit();
