// Muebles reales en la partida: el repaso se hace con la pantalla de verdad (mantener el botón y girar), y luego los
// zombis salen de detrás o al lado, rodean, las balas pegan en el mueble y lo de atrás queda tapado.
// Uso: node tests/cuarto/muebles.mjs
import { instalar, el, errores } from '../juego/dom.mjs';
import { pathToFileURL } from 'node:url';
instalar({ W: 412, H: 915, url: 'http://localhost:8080/?origen=app' });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });
const base = process.env.WWW || new URL('../../www', import.meta.url).pathname, imp = (p) => import(pathToFileURL(base + p).href);
await imp('/js/main.js');
const { G, aim, Z, paso } = globalThis.__juego;
const { camara } = await imp('/js/camera.js'), Cal = await imp('/js/calibracion.js'), Es = await imp('/js/cuarto/escaneo.js'), K = await imp('/js/cuarto/contorno.js'), Mu = await imp('/js/cuarto/muebles.js'), Esc = await imp('/js/escenarios.js');
let mal = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) { mal++; process.exitCode = 1; } };
const R = Math.PI / 180, H = 1.35, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// cuarto: pared al frente a 3,6 m, a los lados a 2,4 m; un sofá separado de la pared del frente y una cómoda pegada a la derecha
const cajas = [[-1.1, 1.9, 0.5, 2.6], [1.85, 0.8, 2.4, 1.9]];
function orilla(a) {
  const dx = Math.sin(a), dz = Math.cos(a); let t = Infinity; for (const [v, l] of [[dz, 3.6], [-dz, 2], [dx, 2.4], [-dx, 2.4]]) if (v > 1e-6) t = Math.min(t, l / v);
  for (const [x0, z0, x1, z1] of cajas) { let p = 0, q = Infinity; for (const [m, n, v] of [[x0, x1, dx], [z0, z1, dz]]) { if (Math.abs(v) < 1e-9) { if (m > 0 || n < 0) q = -1; continue; } p = Math.max(p, Math.min(m / v, n / v)); q = Math.min(q, Math.max(m / v, n / v)); } if (q > p && p > 0) t = Math.min(t, p); }
  return t;
}
const mirar = (a, p) => { aim.dragYaw = a; aim.dragPitch = p; aim.giro = true; };

console.log('La pantalla');
camara.activa = true; camara.error = ''; Esc.elegir('casa'); aim.giro = true; paso(1 / 60);
await Cal.cargar();
let fin = null; Cal.abrir((si) => { fin = si; });
ok(Cal.cal.activa && Cal.cal.fase === 'repasar', 'abre en «repasar»');
mirar(0, 0.1); paso(1 / 60); Es.empezar(); paso(1 / 60);
ok(Cal.cal.traza, 'mantener el botón empieza a repasar');
for (let i = 0; i < 20; i++) paso(1 / 60); ok(K.repasado(Cal.contorno.c) === 0, 'apuntando arriba no anota nada');
for (let g = -85; g <= 85; g += 0.5) { mirar(g * R, -Math.atan(H / orilla(g * R))); paso(1 / 60); }
ok(K.repasado(Cal.contorno.c) > 160 * R, `repasó ${(K.repasado(Cal.contorno.c) / R).toFixed(0)}°`);
Es.soltar(); ok(Cal.cal.fase === 'revisar', 'al soltar con suficiente, muestra lo que reconoció');
const c = Cal.contorno.c; ok(c.muebles.length === 2, `2 muebles: ${c.muebles.map((m) => `${(m.centro / R).toFixed(0)}° a ${m.d.toFixed(1)} m, ${m.ancho.toFixed(1)} m de ancho`).join('; ')}`);
paso(1 / 60); Cal.cerrar(true); ok(fin === true && Cal.calibrado(), '«Así está bien» guarda y sigue');
const g = JSON.parse(localStorage.getItem('sv.cuarto.v1')); ok(g.medidas.length <= 4 && !JSON.stringify(g).includes('mueble'), 'en el teléfono solo quedan las medidas de siempre, sin muebles');

console.log('La partida');
G.estado = 'juego'; G.modo = null; G.coop = null; mirar(0, -0.1); paso(1 / 60);
ok(Mu.hay() && typeof Z.mundo.rodear === 'function', 'los muebles cuentan en Zombis con cámara');
const [sofa, com] = [c.muebles.find((m) => Math.abs(m.centro) < 0.5), c.muebles.find((m) => m.centro > 0.7)];
Z.limpiar(); let dentro = 0, atras = 0, n = 0;
for (let i = 0; i < 400; i++) { const e = Z.generar('walker', 0, 1.4, 3, 6); if (!e) break; n++; for (const m of c.muebles) if (Math.abs(wrap(e.a - m.centro)) < m.abre / 2) { if (m.fondo < 0.75) dentro++; else if (e.d > m.d + 0.3) atras++; else dentro++; } Z.limpiar(); }
ok(dentro === 0 && atras > 20, `de ${n}, ninguno sale metido en un mueble y ${atras} salen de detrás del sofá`);
// uno detrás del sofá: camina hasta mí sin cruzarlo
Z.limpiar(); Z.mundo.frente = null; const e = Z.generar('walker', 0, 0, 3, 3); e.a = sofa.centro + 0.05; e.d = 3.3; e.entra = 0; G.hp = 1e9; let cruza = 0, t = 0;
for (; t < 30 && e.d > 1.3; t += 1 / 60) { Z.actualizar(1 / 60, t, { atacar() {}, gemido() {} }, false); if (e.d < sofa.d + 0.3 && e.d > sofa.d - 0.1 && Math.abs(wrap(e.a - sofa.centro)) < sofa.abre / 2 - 0.02) cruza++; }
ok(e.d <= 1.3 && !cruza, `rodea el sofá y llega en ${t.toFixed(1)} s sin atravesarlo`);
// balas
const dir = (a, p) => [Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)];
const al = Math.atan((sofa.alto * 0.5 - H) / sofa.d), g1 = Mu.golpe(...dir(sofa.centro, al)); ok(g1 && Math.abs(Math.hypot(g1.x, g1.z) - sofa.d) < 0.02, 'una bala a media altura pega en el sofá, a su distancia');
ok(!Mu.golpe(...dir(sofa.centro, 0)), 'una bala por encima pasa'); ok(!Mu.golpe(...dir(-1.2, al)), 'y por el lado también');
ok(Mu.golpe(...dir(sofa.centro, Math.atan((sofa.alto - H) / (sofa.d + 0.2)))).ny === 1, 'desde arriba pega en el asiento');
ok(!Mu.libre(Math.sin(com.centro) * (com.d + 0.1), Math.cos(com.centro) * (com.d + 0.1)) && Mu.libre(0, 1.2), 'un barril del juego no se pone encima de un mueble');

console.log('Tapar');
{
  const ctx = G.ctx, W = G.W, HH = G.H; mirar(sofa.centro, -0.35); for (let i = 0; i < 3; i++) paso(1 / 60);
  const lista = []; Mu.juntar(lista); ok(lista.length >= 3, `el sofá se parte en ${lista.length} pedazos para ordenarlos con los zombis`);
  ctx.save(); ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0); ctx.fillStyle = '#f00'; ctx.fillRect(0, 0, W, HH); for (const o of lista) o.pinta(ctx); ctx.restore();
  const m = lista[lista.length >> 1], px = (x, y) => ctx.getImageData(Math.round(x * G.dpr), Math.round(y * G.dpr), 1, 1).data[3], X = (m.x0 + m.x1) / 2, Y = (m.ya + m.ta) / 2;
  ok(px(X, Y) === 0, 'donde está el sofá se ve la cámara'); ok(px(X, m.ta - 12) === 255 && px(X, m.ya + 12) === 255, 'y por encima y por debajo sigue lo del juego');
  const t0 = performance.now(); for (let i = 0; i < 2000; i++) { lista.length = 0; Mu.juntar(lista); } console.log(`    ${((performance.now() - t0) / 2000).toFixed(3)} ms por cuadro en calcularlos`);
  G.modo = { id: 'versus' }; ok(!Mu.hay() && !Mu.golpe(...dir(sofa.centro, al)), 'en Guerra no cuentan: a todos les queda la misma arena'); G.modo = null;
}
console.log('Corregir');
Cal.abrir(() => {}); ok(Cal.cal.fase === 'revisar', 'al volver a abrir, muestra lo que ya reconoció');
{
  const m = Cal.contorno.c.muebles.find((q) => Math.abs(q.centro - sofa.centro) < 0.1);
  aim.yaw = m.centro; aim.pitch = -0.1; Es.corregirAltura(); ok(Cal.cal.alto === m, '«Corregir altura» toma el mueble que está en la mira'); Es.actualizarCal(); const quiere = 1.35 + m.d * Math.tan(-0.1);
  ok(Math.abs(Cal.contorno.c.muebles.find((q) => q.clave === m.clave).alto - quiere) < 0.01, `y el borde de arriba sigue a la mira (${quiere.toFixed(2)} m)`); Es.dejarAltura(); ok(!Cal.cal.alto && Cal.cal.activa, 'Listo la deja puesta y sigue en la revisión');
}
K.cambiar(c, com.centro); Cal.usarContorno(); ok(Cal.contorno.c.muebles.length === 1, '«No es un mueble» lo quita'); Cal.cerrar(true);
Cal.borrar(); paso(1 / 60); ok(!Mu.hay() && Z.mundo.rodear === null, 'al borrar mis datos se va todo');
ok(errores.length === 0, `sin errores (${errores.length})`); for (const x of errores.slice(0, 3)) console.log(x);
console.log(mal ? `\n${mal} fallas` : '\nTodo bien'); process.exit(mal ? 1 : 0);
