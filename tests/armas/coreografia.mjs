// Caídas y remates: con el esqueleto de verdad del soldado, que nadie se hunda en el piso, flote ni quede con un brazo
// parado; y que cada arma y cada parte del cuerpo tenga su remate, con nombre en los dos idiomas.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), imp = (p) => import(pathToFileURL(path.join(R, 'www', p)).href);
const T = await imp('vendor/three/three.module.min.js');
const C = await imp('js/armas3d/coreografia.js'), Poses = await imp('js/armas3d/poses.js'); Poses.iniciar(T);
let mal = 0; const ok = (c, t) => { console.log((c ? '  ✓ ' : '  ✗ ') + t); if (!c) mal++; };
function esqueleto(f) {
  const b = fs.readFileSync(path.join(R, 'www', f)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), H = j.skins[0].joints, hu = {};
  for (const i of H) { const n = j.nodes[i], o = new T.Bone(); o.name = n.name; o.position.set(...(n.translation || [0, 0, 0])); if (n.rotation) o.quaternion.set(...n.rotation); hu[i] = o; }
  for (const i of H) for (const k of j.nodes[i].children || []) if (hu[k]) hu[i].add(hu[k]);
  return Poses.esqueleto(H.map((i) => hu[i]));
}
const z = esqueleto('modelos/soldado/soldado.glb');
Poses.posarSoldado(z, { t: 1, paso: 0, vx: 0, vz: 0, mov: 0, retro: 0, golpe: 0, golpeLado: 1, muerto: false, tm: 0, lado: 1, nace: 0, v: 0, bajo: 0, mira: 0 });
const de = C.copiar(z), V = new T.Vector3();
const alto = (S, n) => V.copy(z.p[n]).applyQuaternion(S.q).y + S.y;
for (const n in C.CAIDAS) {
  let peor = 0, quien = '', acostado = 0;
  for (const esp of [false, true]) for (const hacia of [0, 1.5, -2.5]) {
    const S = C.posar(T, z, C.CAIDAS[n].K, C.CAIDAS[n].dura + 0.4, de, { esp, hacia });
    for (const h of ['manoD', 'manoI', 'antebrazoD', 'antebrazoI', 'pieD', 'pieI', 'cabeza']) { const a = alto(S, h); if (a > peor) { peor = a; quien = h; } }
    acostado = Math.max(acostado, alto(S, 'pecho'));
  }
  ok(peor < 0.46 && acostado < 0.34, `${n}: acostado (pecho a ${acostado.toFixed(2)} m; lo más alto, ${quien} a ${peor.toFixed(2)} m)`);
}
// ---------------------------------------------------------------- remates
globalThis.document = globalThis.document || { getElementById: () => null, addEventListener() {}, documentElement: { style: {} }, createElement: () => ({ style: {}, getContext: () => null, classList: { add() {}, remove() {}, toggle() {} } }), querySelectorAll: () => [], querySelector: () => null, body: { classList: { add() {}, remove() {}, toggle() {} } } };
globalThis.window = globalThis.window || Object.assign(globalThis, { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) });
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.location = globalThis.location || { search: '', href: 'http://localhost/', hash: '' };
const Re = await imp('js/guerra/remates.js'), Rz = await imp('js/remate-zombi.js'), es = (await imp('i18n/es.js')).default || (await imp('i18n/es.js')).es, en = (await imp('i18n/en.js')).default || (await imp('i18n/en.js')).en;
const usados = new Set(); let sin = [];
for (const arma of ['rifle', 'magnum', 'escopeta', 'pistola']) for (const p of ['cabeza', 'torso', 'brazo', 'pierna', 'granada']) { const id = Re.cual(arma, p); if (!Re.REMATES[id]) sin.push(arma + '/' + p); usados.add(id); }
ok(!sin.length && usados.size === Object.keys(Re.REMATES).length, `Guerra: toda arma y parte tiene remate y ninguno sobra (${usados.size})${sin.length ? ' faltan ' + sin : ''}`);
const usadosZ = new Set(); sin = [];
for (const arma of ['rifle', 'magnum', 'escopeta', 'pistola']) for (const zona of ['cabeza', 'torso', 'brazo', 'pierna', 'explosion', 'golpe']) for (const tipo of ['walker', 'runner', 'brute']) for (const ultimo of [false, true]) { const id = Rz.cual({ arma, zona, tipo, ultimo }); if (!Rz.TIPOS[id]) sin.push(id); usadosZ.add(id); }
ok(!sin.length && usadosZ.size === Object.keys(Rz.TIPOS).length, `Zombis: toda baja tiene remate y ninguno sobra (${usadosZ.size})`);
sin = [...usados, ...usadosZ].filter((id) => !es['gt.r.' + id] || !en['gt.r.' + id]); ok(!sin.length, 'todos tienen nombre en español y en inglés' + (sin.length ? ': faltan ' + sin : ''));
const pie = new Set(['estatua', 'cerco', 'manos']); // estos no terminan acostados: en piedra o de rodillas
for (const [de0, lista] of [['Guerra', Re.REMATES], ['Zombis', Rz.TIPOS]]) { let malo = [], hondo = 0; for (const id in lista) {
  for (let q = 0; q <= 2.4; q += 0.05) { const S = C.posar(T, z, lista[id].K, q, de, {}); let bajo = 9; for (const h of ['pieD', 'pieI', 'manoD', 'manoI', 'cabeza', 'pelvis']) bajo = Math.min(bajo, alto(S, h)); hondo = Math.min(hondo, bajo); }
  if (!pie.has(id) && id !== 'ceniza') { const S = C.posar(T, z, lista[id].K, 2.4, de, {}); if (alto(S, 'pecho') > 0.36) malo.push(id + ' ' + alto(S, 'pecho').toFixed(2)); } }
  ok(!malo.length && hondo > -0.02, `${de0}: los remates terminan en el piso y nadie se hunde (${hondo.toFixed(2)} m)${malo.length ? ' · ' + malo : ''}`); }
ok(Object.values(Re.REMATES).every((r) => r.corto >= 1.5 && r.corto <= 2), 'cada remate de Guerra dura entre 1,5 y 2 s');
{ // el tiempo lento se acaba solo y no se encadena
  Rz.vaciar(); const e = { d: 5, rem: null }, b = { arma: 'rifle', zona: 'cabeza', tipo: 'walker', d: 5, ultimo: true, solo: true }; let mundo = 0, reloj = 0; Rz.baja(e, b); for (; reloj < 3; reloj += 1 / 60) mundo += Rz.paso(1 / 60);
  ok(mundo > 1.9 && mundo < 2.5 && Rz.paso(1 / 60) === 1 / 60 && Rz.zoom() === 1, `el tiempo lento le quita ${(reloj - mundo).toFixed(2)} s al mundo y se termina solo`);
  ok(!Rz.merece({ ...b, ultimo: false }) && !Rz.merece({ arma: 'rifle', zona: 'torso', tipo: 'walker', d: 3 }), 'no sale en cada baja: espera entre uno y otro, y no en los tiros de siempre');
  Rz.vaciar(); Rz.baja(e, { ...b, solo: false }); ok(Rz.paso(1 / 60) === 1 / 60, 'con otros jugadores el tiempo no se frena');
}
if (mal) { console.log(mal + ' fallos'); process.exit(1); } console.log('Todo bien');
