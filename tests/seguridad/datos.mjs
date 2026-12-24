// Datos del jugador: código de sala que no se adivina, nombres ajenos limpios, «Borrar mis datos» y qué sale del celular.
// Uso: node tests/seguridad/datos.mjs
import { readFileSync } from 'node:fs';
import { $, RAIZ, avanzar, errores, instalar } from '../juego/dom-real.mjs';
import { PeerFalso, instalarRed } from '../net/peer-falso.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
/** El reloj de la prueba es de mentira: hay que moverlo mientras se espera. */
const listo = async (p) => { let r, fin = false; p.then((x) => { r = x; fin = true; }, (e) => { console.log(e); fin = true; }); while (!fin) await avanzar(20); return r; };
const leer = (f) => readFileSync(`${RAIZ}${f}`, 'utf8');

const antes = {
  'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, nombre: 'Brisa' }), 'sv.record.v1': '900', 'sv.idioma.v1': 'es',
  'sv.cuarto.v1': JSON.stringify({ medidas: [2, 3], t: Date.now() }), 'sv.crec.amigos.v1': JSON.stringify({ amigos: { 'n:ana': { nombre: 'Ana', mejor: 5 } } }),
  'sv.errores.v1': '[]', 'sv.algoNuevo.v9': 'x', 'sv.tienda.v1': JSON.stringify({ consumibles: { kit: 2 }, entregados: ['tok-1'] }),
  'sv.pase.v1': JSON.stringify({ activo: true, plan: 'pase_encierro', fuente: 'play', token: 'tok-2' }), 'ajeno': 'de otra página',
};
instalar({ W: 360, H: 640 });
/** Almacenamiento como el del navegador: también se puede recorrer (length y key), que es como borra datos.js. */
function almacen(inicial) {
  const m = new Map(Object.entries(inicial));
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}
globalThis.localStorage = almacen(antes); globalThis.sessionStorage = almacen({ 'sv.sesion.v1': 'x', 'sv.origen.v1': 'app' });
await import('../../www/js/main.js');
await avanzar(300);
const { G } = globalThis.__juego;
const base = '../../www/js/';
const Datos = await import(base + 'datos.js'), net = await import(base + 'net.js'), Co = await import(base + 'coop.js');
const Alm = await import(base + 'crecimiento/almacen.js'), Cuenta = await import(base + 'cuenta.js');

console.log('código de sala');
instalarRed();
const codigos = new Set(), letras = new Set();
const real = Math.random; Math.random = () => 0.5; // si dependiera de Math.random, saldrían todos iguales
for (let i = 0; i < 40; i++) { const s = await listo(net.createRoom({ name: 'Ana', max: 4 })); codigos.add(s.code); for (const c of s.code) letras.add(c); s.close(); }
Math.random = real;
ok([...codigos].every((c) => /^[A-HJ-NP-Z2-9]{8}$/.test(c)), `8 caracteres, sin los que se confunden (${[...codigos][0]})`);
ok(codigos.size === 40 && letras.size >= 28, `al azar de verdad: 40 salas distintas, ${letras.size} de 32 caracteres usados`);
ok(/length\(\) <= 8/.test(leer('android/app/src/main/java/com/encierroz/juego/SistemaPlugin.java')), 'la app de Android abre enlaces con ese largo');

console.log('nombres de otros jugadores');
const A = await listo(net.createRoom({ name: 'Ana', max: 8 }));
const nombre = async (n) => {
  const p = new PeerFalso({}); await listo(new Promise((r) => p.on('open', r)));
  const c = p.connect('com-encierroz-juego-' + A.code); await listo(new Promise((r) => c.on('open', r)));
  c.send(JSON.stringify({ t: 'h', name: n, v: 1 })); await avanzar(40);
  const l = A.players(); return l[l.length - 1].name;
};
ok(await nombre('Be\u202Eto\u200B\n\u0000 Ruiz') === 'Beto Ruiz', 'sin letras invisibles ni texto volteado');
ok((await nombre('Z' + '\u0335'.repeat(60) + 'oe')).length <= 24, 'sin montones de tildes encimadas');
ok(await nombre({ a: 1 }) === 'Compañero' && await nombre('\u200B\u200B') === 'Compañero', 'vacío o raro: "Compañero"');
ok(await nombre('José Ñandú 日本') === 'José Ñandú 日本', 'los nombres normales no cambian');
A.close();

console.log('lo que sale del celular');
ok(/^[0-9a-f]{32}$/.test(Alm.idParaAmigos()) && Alm.idParaAmigos() === Alm.idParaAmigos(), 'el id que ven los amigos es estable');
ok(Alm.idParaAmigos() !== Cuenta.getPlayer().id, 'y no es el de la cuenta, que acompaña las compras');
const T = await import(base + 'tienda.js'); let cuerpo = '';
await T.crearVerificador({ verificarUrl: 'https://x.example/verificar' }, async (u, o) => { cuerpo = o.body; return { ok: true, json: async () => ({ ok: true, expira: null }) }; })({ itemId: 'pase_encierro', purchaseToken: 't', tipo: 'suscripcion' });
ok(Object.keys(JSON.parse(cuerpo)).sort().join() === 'itemId,paquete,purchaseToken,tipo', 'al comprobar una compra solo va el comprobante, nada del jugador');

console.log('borrar mis datos');
let recargas = 0; const bot = document.querySelectorAll('button').find((b) => b.textContent === 'Borrar mis datos');
ok(!!bot, 'el botón está en Ajustes');
bot.click = () => Datos.tocar(bot, () => { recargas++; });
const g0 = G.estado; G.estado = 'juego'; bot.click(); bot.click(); G.estado = g0;
ok(recargas === 0 && localStorage.getItem('sv.record.v1') === '900', 'en plena partida no borra');
bot.click();
ok(recargas === 0 && /otra vez/.test(bot.textContent) && /compras se quedan/.test($('avisoGlobal').textContent), 'el primer toque explica y no borra');
await avanzar(Datos.ESPERA_MS + 200);
ok(bot.textContent === 'Borrar mis datos', 'si no confirma, se olvida');
bot.click(); bot.click();
const quedan = []; for (let i = 0; i < localStorage.length; i++) quedan.push(localStorage.key(i));
ok(recargas === 1, 'el segundo toque borra y abre el juego de nuevo');
ok(quedan.length >= 4 && !localStorage.getItem('sv.algoNuevo.v9') && quedan.every((k) => k === 'ajeno' || Datos.SE_QUEDA.includes(k)), `solo queda lo anunciado (${quedan.join(', ')})`);
ok(localStorage.getItem('sv.tienda.v1') === antes['sv.tienda.v1'] && localStorage.getItem('sv.pase.v1') === antes['sv.pase.v1'], 'las compras siguen intactas');
ok(sessionStorage.getItem('sv.sesion.v1') === null && sessionStorage.getItem('sv.origen.v1') === 'app', 'también se borra lo de esta pestaña, sin perder que es la app');
ok(!Co.activo(), 'sin sala abierta');

console.log('app de Android y compilación');
const man = leer('android/app/src/main/AndroidManifest.xml'), xml = (f) => leer(`android/app/src/main/res/xml/${f}.xml`).replace(/<!--[\s\S]*?-->/g, '');
ok(/dataExtractionRules="@xml\/copia_reglas"/.test(man) && /fullBackupContent="@xml\/copia_reglas_11"/.test(man), 'la copia de seguridad tiene reglas');
ok(/cloud-backup disableIfNoEncryptionCapabilities="true"/.test(xml('copia_reglas')), 'Android 12+: sin cifrado no hay copia en la nube');
ok((xml('copia_reglas_11').match(/<include /g) || []).length === (xml('copia_reglas_11').match(/requireFlags="clientSideEncryption"/g) || []).length, 'Android 9 a 11: todo lo que se copia va cifrado');
ok(!/path="\."/.test(xml('file_paths')), 'la app no ofrece todo su almacenamiento a otras apps');
ok((leer('.github/workflows/android.yml').match(/uses: .*/g) || []).every((l) => /@[0-9a-f]{40} # v/.test(l)), 'la compilación usa piezas fijas, no versiones que alguien pueda cambiar');
ok(errores.length === 0, 'sin errores ' + errores.slice(0, 2).join(' | '));
process.exit();
