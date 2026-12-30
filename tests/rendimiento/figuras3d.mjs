// Armas y figuras 3D juntas, con Three.js y los modelos de verdad sobre un WebGL que solo cuenta (gl-contador.mjs): dibujos,
// triángulos, memoria y descarga en las peores escenas; y, en un celular lento, que vuelva solo al dibujo de siempre, suelte
// la memoria y no lo intente otra vez. No dice cuántos cuadros por segundo da un celular.
// Uso: node tests/rendimiento/figuras3d.mjs
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { instalar, el, errores } from '../juego/dom.mjs';
import { contador } from './gl-contador.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const W = 412, H = 915, D = 2, WWW = new URL('../../www/', import.meta.url).pathname, MB = 1048576;
instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
globalThis.devicePixelRatio = D;
let g = contador(WWW);
const imp = (p) => import(new URL('../../www/js/' + p, import.meta.url).href);
await imp('main.js');
const [V, F, E, Fe, { medirCuadro, ponerModo }, { capa3d }, Av] = await Promise.all(['armas3d/visor.js', 'armas3d/figuras.js', 'armas3d/encender.js', 'armas3d/encender-figuras.js', 'rendimiento.js', 'gun.js', 'avatares.js'].map(imp));
const { G, aim, Z, paso } = globalThis.__juego;
el('btnSolo').click(); for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 25));
G.ctx = new Proxy({ canvas: { width: W * D, height: H * D } }, { get: (t, k) => (k === 'canvas' ? t.canvas : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 9 }) : k === 'getTransform' ? () => ({ a: D, b: 0, c: 0, d: D, e: 0, f: 0 }) : () => {}), set: () => true });

// ---------------------------------------------------------------- escenas
let gente = [];
const modo = { dibujar(ctx) { const l = []; for (const f of gente) if (Av.maquetar(f, f.a, f.dist)) l.push(f); l.sort((x, y) => y.prof - x.prof); Av.preparar(ctx, l); for (const f of l) Av.dibujar(ctx, f, f.o3); } }; // como modos/versus.js
const zombis = (n, d) => { Z.limpiar(); G.porGenerar = 5; G.genT = 99; for (let k = 0; k < n; k++) Object.assign(Z.generar(['walker', 'walker', 'runner', 'brute'][k % 4], 0, 0, 5, 5), { a: (k - (n - 1) / 2) * 0.09, d: d + k * 0.9, atk: 99, entra: 0 }); };
const rivales = (n, d) => { gente = Array.from({ length: n }, (_, k) => ({ a: (k - (n - 1) / 2) * 0.11, dist: d + k, o3: { color: '#ef4444', nombre: 'J' + k, hp: 100, frente: true, rel: 0.3, vx: 1, vz: 0, lado: 1, flash: k % 2 === 0, muerto: false, tm: 0, inv: false, t: 1, paso: 0 } })); G.modo = n ? modo : null; };
function medir(nz, nr, arma, tiros) {
  G.cur = arma; G.cambioK = 1; rivales(nr, 3); zombis(nz, 2);
  const N = 120, avanza = (i) => { if (i % 20 === 0) zombis(nz, 2); G.hp = 100; aim.dragYaw = 0; aim.dragPitch = -0.1; G.gatillo = tiros && i % 6 < 3; G.inv[arma].cargador = 20; for (const f of gente) { f.o3.t += 1 / 60; f.o3.paso = (f.o3.paso + 0.02) % 1; } paso(1 / 60); };
  for (let i = 0; i < 50; i++) avanza(i); // lo que tarda el arma en asentarse en las manos y guardar su foto (gun.js)
  g.cero(); let pico = 0; for (let i = 0; i < N; i++) { const a = g.cu.triangulos; avanza(i); pico = Math.max(pico, g.cu.triangulos - a); }
  G.gatillo = false; const r = { dibujos: g.cu.dibujos / N, triangulos: pico, mpx: g.cu.pixeles / N / 1e6, kb: g.cu.subido / N / 1024, tamanos: g.cu.tamanos }; gente = []; G.modo = null; Z.limpiar(); return r;
}
const dice = (r) => `${r.dibujos.toFixed(0)} dibujos por cuadro, ${Math.round(r.triangulos / 1000)} mil triángulos en el peor, ${r.mpx.toFixed(1)} millones de píxeles, ${r.kb.toFixed(0)} KB subidos`;
for (const ligera of [false, true]) {
  const q = ligera ? '4 GB o menos' : 'normal';
  F.soltar(); V.soltarTodo(); g = contador(WWW);
  await V.preparar({ ...g.opciones, ligera });
  for (const id of ['pistola', 'escopeta', 'rifle', 'magnum']) for (const t of (await V.pedir(id)).texturas) V.interno().r.initTexture(t);
  await F.pedir('zombi'); await F.pedir('soldado'); V.prender(); F.limitar(F.maximo()); F.prender();
  const armas = g.memoria();
  const casos = [['quieto, sin nadie a la vista', 0, 0, 0, false, 1, 13000], ['1 zombi cerca', 1, 0, 2, false, 5, 50000], ['14 zombis y ráfaga de rifle', 14, 0, 2, true, 26, 130000], ['Guerra: 7 rivales y ráfaga', 0, 7, 2, true, 26, 150000], ['Guerra con zombis: 7 rivales y 14 zombis', 14, 7, 2, true, 45, 240000]];
  for (const [t, nz, nr, arma, tiros, maxD, maxT] of casos) {
    const r = medir(nz, nr, arma, tiros);
    ok(r.dibujos <= maxD && r.triangulos <= maxT && r.tamanos <= 2, `${q} · ${t}: ${dice(r)}`);
  }
  const m = g.memoria();
  ok(m.texturas < (ligera ? 60 : 125) * MB, `${q} · texturas con las 4 armas, zombis y rivales: ${(m.texturas / MB).toFixed(0)} MB (armas ${(armas.texturas / MB).toFixed(0)}); mallas ${(m.mallas / MB).toFixed(1)}; lienzo de ${g.lienzo.width}×${g.lienzo.height}, unos ${(m.lienzo / MB).toFixed(0)}`);
  F.soltar(); const s = g.memoria(); V.soltarTodo(); const z = g.memoria();
  ok(s.texturas < armas.texturas + 0.5 * MB, `${q} · al apagar las figuras se devuelven sus texturas (quedan ${(s.texturas / MB).toFixed(1)} MB)`);
  ok(z.texturas < 0.5 * MB && z.mallas < 0.1 * MB, `${q} · al soltar todo no queda nada (${(z.texturas / MB).toFixed(2)} MB)`);
}

// ---------------------------------------------------------------- celulares: el tiempo de cada cuadro sale de lo que se le pidió
// ms = lo que cuesta el dibujo de siempre + lo que cuesta el 3D pedido en ese cuadro; la pantalla no baja de 16,7
let bajadas = [];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
async function celular(c, seg, o = {}) {
  if (!o.sigue) { F.soltar(); V.soltarTodo(); g = contador(WWW); if (!o.recuerda) for (const k of ['sv.armas3d.v1', 'sv.figuras3d.v1']) localStorage.removeItem(k); bajadas = []; ponerModo('auto'); const leer = g.opciones.leer; E.iniciarArmas3d({ ...g.opciones, ligera: true, modo: 'auto', figurasModo: 'auto', leer: async (u) => { bajadas.push(u.split('/').pop()); return leer(u); } }); }
  const hist = []; let lentos = 0;
  for (let s = 0; s < seg; s++) {
    let suma = 0;
    for (let i = 0; i < 60; i++) {
      if (i % 30 === 0) { G.estado = 'juego'; zombis(8, 2); } G.hp = 100; G.cur = 2; G.cambioK = 1; aim.dragYaw = 0; aim.dragPitch = -0.1; G.gatillo = i % 6 < 3; G.inv[2].cargador = 20;
      const t = g.cu.triangulos, p = g.cu.pixeles; paso(1 / 60);
      const ms = Math.max(16.7, c.base * (o.calor || 1) + (g.cu.triangulos - t) / 1e5 * c.tri + (g.cu.pixeles - p) / 1e6 * c.px); medirCuadro(ms); suma += ms;
    }
    E.revisar(); await espera(E.estado.fase === 'cargando' || Fe.estado.fase === 'cargando' ? 120 : 0);
    hist.push(suma / 60); if (suma / 60 > 20) lentos++;
  }
  return { hist, lentos, fin: hist.slice(-5).reduce((a, b) => a + b) / 5, armas: E.estado.fase, fig: Fe.estado.fase, tope: Fe.estado.tope, mem: g.memoria(), pinta: !!capa3d.dibujar };
}
const di = (r) => `armas ${r.armas}, figuras ${r.fig}; al final ${r.fin.toFixed(1)} ms por cuadro; ${r.lentos} s por debajo de 50 cuadros; ${(r.mem.texturas / MB).toFixed(0)} MB`;
{
  let r = await celular({ base: 9, tri: 2, px: 1 }, 60);
  ok(r.armas === 'lista' && r.fig === 'lista' && r.lentos === 0, `celular que puede con todo: ${di(r)}`);
  r = await celular({ base: 12, tri: 14, px: 3 }, 90);
  ok(r.armas === 'lista' && r.fig === 'no' && r.fin < 18 && r.mem.texturas < 30 * MB, `puede con las armas y no con las figuras: ${di(r)}`);
  r = await celular({ base: 14, tri: 8, px: 8 }, 60);
  ok(r.fig === 'no' && r.lentos <= 9 && r.fin < 18.5, `si con las figuras va muy lento, no espera al final de la prueba (antes, 20 s): ${di(r)}`);
  r = await celular({ base: 14, tri: 60, px: 14 }, 60);
  ok(r.armas === 'no' && !r.pinta && r.fin < 18 && r.mem.texturas < MB, `no puede con ninguna, vuelve al dibujo de siempre: ${di(r)}`);
  r = await celular({ base: 14, tri: 60, px: 14 }, 30, { recuerda: true });
  ok(r.armas === 'no' && !bajadas.length && r.lentos === 0, `y la próxima partida ni las descarga (${bajadas.length} archivos)`);
  await celular({ base: 9, tri: 2, px: 1 }, 50);
  r = await celular({ base: 9, tri: 8, px: 4 }, 90, { sigue: true, calor: 2.6 });
  ok(r.armas !== 'lista' && r.fig !== 'lista' && !r.pinta, `se calienta a mitad de la partida: también las apaga: ${di(r)}`);
  await celular({ base: 9, tri: 2, px: 1 }, 50); const antes = bajadas.length;
  g.perder(); await espera(5); ok(!capa3d.dibujar && G.estado === 'juego', 'Android se lleva la memoria gráfica: la partida sigue con el dibujo de siempre');
  r = await celular({ base: 9, tri: 2, px: 1 }, 40, { sigue: true });
  ok(r.armas === 'lista' && r.fig === 'lista' && bajadas.length > antes, `y vuelven solas: ${di(r)}`);
}

// ---------------------------------------------------------------- descarga
const pesa = (l) => l.reduce((a, f) => a + (/\.glb$/.test(f) ? fs.statSync(WWW + f).size : gzipSync(fs.readFileSync(WWW + f), { level: 9 }).length), 0) / 1024;
const motor = pesa(['vendor/three/three.module.min.js', 'vendor/three/gltf.min.js']);
{
  const a = ['pistola', 'escopeta', 'rifle', 'magnum'].map((n) => pesa([`modelos/${n}/${n}.glb`])), ma = pesa(['modelos/mano/mano.glb']), z = pesa(['modelos/zombi/zombi.glb']), so = pesa(['modelos/soldado/soldado.glb']);
  ok(motor + a[0] + ma + so < 1250, `invitado por enlace en Guerra: ${Math.round(motor + a[0] + ma + so)} KB en 3D ya empezada la partida (motor ${Math.round(motor)}, pistola ${Math.round(a[0])}, manos ${Math.round(ma)}, rival ${Math.round(so)}); todo junto ${Math.round(motor + ma + z + so + a.reduce((x, y) => x + y))}`);
}
ok(!errores.length, `sin errores ${errores.slice(0, 2).join(' | ')}`);
process.exit(process.exitCode || 0);
