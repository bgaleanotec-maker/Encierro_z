// Prueba de comodidad contra el mareo (www/js/comodo.js): en Zombis los enemigos aparecen al frente
// de la partida (no alrededor) salvo que el jugador elija 360°, el zigzag no los saca del frente,
// la viñeta de giro y el aviso de descanso.
// Uso: node tests/juego/v2-comodo.mjs
import { instalar, errores } from './dom.mjs';
import { pathToFileURL } from 'node:url';

instalar({ W: 540, H: 1200, url: 'http://localhost:8080/' });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });
const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const imp = (p) => import(pathToFileURL(base + p).href);
await imp('/js/main.js');
const { G, aim, Z, paso } = globalThis.__juego;
const game = await imp('/js/game.js');
const C = await imp('/js/comodo.js');
const { settings } = await imp('/js/settings.js');

const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
const maxDesvio = (f) => Math.max(...Z.enemigos.filter((e) => !e.muerto).map((e) => Math.abs(wrap(e.a - f))));

console.log('ajustes');
ok(settings.giro === '120' && settings.comodo === true, 'por defecto: zombis al frente (120°) y viñeta de giro encendida');
const gr = (v) => Math.round(C.arcoAjuste(v) * 2 * 180 / Math.PI);
ok(gr('90') === 90 && gr('120') === 120 && gr('180') === 180 && gr('360') === 360 && gr('otro') === 120, 'arcos: 90°, 120°, 180° y 360°; valor raro = 120°');

console.log('aparición al frente');
Z.limpiar();
Z.mundo.frente = 0.4; Z.mundo.arco = C.arcoAjuste('120');
let peor = 0;
for (let i = 0; i < 400; i++) {
  const e = Z.generar('walker', Math.random() * 6 - 3, Math.PI, 18, 28);
  if (!e) { Z.limpiar(); continue; }
  peor = Math.max(peor, Math.abs(wrap(e.a - 0.4)));
}
ok(peor <= Z.mundo.arco + 1e-9, `400 zombis pedidos alrededor: todos al frente (máx ${(peor * 180 / Math.PI).toFixed(0)}° de 60°)`);
Z.limpiar();
const rmin = Z.mundo.rangoMin; Z.mundo.rangoMin = Math.PI; // Apagón: antes, siempre alrededor
for (let i = 0; i < 30; i++) Z.generar('runner', 2.5, 0.2, 18, 28);
ok(maxDesvio(0.4) <= Z.mundo.arco + 1e-9, 'Apagón (que pedía 360°) también respeta el frente');
Z.limpiar(); Z.mundo.rangoMin = rmin;
const pu = Z.mundo.puerta; Z.mundo.puerta = () => 0.4 + Math.PI; // puerta a la espalda
for (let i = 0; i < 30; i++) Z.generar('walker', 0.4, 0.3, 18, 28);
ok(maxDesvio(0.4) <= Z.mundo.arco + 1e-9, 'una puerta a la espalda no trae zombis por detrás');
Z.mundo.puerta = pu;

console.log('el zigzag no los saca del frente');
Z.limpiar();
for (let i = 0; i < 12; i++) { const e = Z.generar('runner', 0.4, 0.95, 24, 28); if (e) e.a = wrap(0.4 + (i % 2 ? 1 : -1) * Z.mundo.arco); }
const cb = { atacar() {}, gemido() {} };
for (let i = 0; i < 600; i++) Z.actualizar(1 / 60, i / 60, cb, true);
ok(maxDesvio(0.4) <= Z.mundo.arco + 0.15 + 1e-9, `10 s de corredores en el borde: siguen al frente (máx ${(maxDesvio(0.4) * 180 / Math.PI).toFixed(0)}°)`);

console.log('360° si el jugador lo elige');
Z.limpiar();
Z.mundo.arco = C.arcoAjuste('360');
for (let i = 0; i < 40; i++) Z.generar('walker', 0.4, Math.PI, 18, 28);
ok(maxDesvio(0.4) > 2, `con 360° aparecen alrededor (hasta ${(maxDesvio(0.4) * 180 / Math.PI).toFixed(0)}°)`);
Z.limpiar();

console.log('partida real');
settings.giro = '120';
game.nuevaPartida(false);
ok(Z.mundo.frente === null && Z.mundo.arco === C.arcoAjuste('120'), 'al empezar, el frente se fija con el primer zombi');
aim.dragYaw = 1.2; aim.dragPitch = -0.1;
game.iniciarOleada(6); // oleada alta: antes ya pedía casi 360°
for (let i = 0; i < 60 * 8; i++) { paso(1 / 60); if (i > 150) aim.dragYaw = wrap(1.2 + Math.sin(i / 25) * 0.8); } // luego gira mientras juega
ok(Z.mundo.frente !== null && Math.abs(wrap(Z.mundo.frente - 1.2)) < 0.05, 'el frente quedó donde miraba al empezar');
ok(Z.enemigos.some((e) => !e.muerto) && maxDesvio(Z.mundo.frente) <= Z.mundo.arco + 0.4, `oleada 6 con el jugador girando: zombis al frente (máx ${(maxDesvio(Z.mundo.frente) * 180 / Math.PI).toFixed(0)}°)`);
settings.giro = '360';
game.nuevaPartida(false);
ok(Z.mundo.arco === Math.PI, 'con "Todo alrededor" la partida usa 360°');
settings.giro = '120';
G.estado = 'titulo'; paso(1 / 60);
ok(Z.mundo.frente === null, 'en el título no queda frente fijo');

console.log('viñeta de giro y descanso');
C.reiniciar();
for (let i = 0; i < 30; i++) C.actualizar(1 / 60, 0.005, true); // giro lento (0,3 rad/s)
ok(C.intensidad() === 0, 'girando despacio: sin viñeta');
for (let i = 0; i < 30; i++) C.actualizar(1 / 60, 0.08, true); // giro rápido (4,8 rad/s)
const fuerte = C.intensidad();
ok(fuerte > 0.3 && fuerte <= 0.55, `girando rápido: viñeta ${fuerte.toFixed(2)}`);
let llamadas = 0;
const ctx = { save() {}, restore() {}, fillRect() { llamadas++; }, createRadialGradient: () => ({ addColorStop() {} }), set fillStyle(v) {} };
C.dibujar(ctx, 540, 1200);
ok(llamadas === 1, 'la viñeta es un solo relleno');
settings.comodo = false;
ok(C.intensidad() === 0, 'con el ajuste apagado: sin viñeta');
settings.comodo = true;
C.reiniciar();
let avisos = 0;
for (let i = 0; i < 25 * 60; i++) if (C.actualizar(1, 0, true)) avisos++; // 25 min
ok(avisos === 1, 'un aviso de descanso a los 20 minutos de juego');
C.reiniciar();
for (let i = 0; i < 25 * 60; i++) if (C.actualizar(1, 0, false)) avisos++;
ok(avisos === 1, 'en el menú o en pausa no cuenta');

console.log('retroceso y sacudida no mueven el mundo');
const { cam } = await imp('/js/world.js');
game.nuevaPartida(false); G.estado = 'juego';
Z.limpiar(); aim.dragYaw = 0.3; aim.dragPitch = 0;
const e0 = Z.generar('walker', 0.3, 0, 8, 8); e0.a = 0.3; e0.d = 8; e0.pacifico = true;
G.retroP = 0; G.retroY = 0; G.shake = 0; paso(1 / 60);
const quieto = { cx: cam.cx, cy: cam.cy, yaw: cam.yaw, pitch: cam.pitch };
G.retroP = 0.08; G.retroY = 0.03; G.shake = 18; paso(1 / 60);
ok(cam.yaw === quieto.yaw && cam.pitch === quieto.pitch && cam.cx === quieto.cx && cam.cy === quieto.cy, 'con retroceso y sacudida fuertes, la vista del mundo no se mueve (sigue pegada a la cámara)');
ok(G.retY < -20 && G.retX > 5, `el retroceso sube la mira (${G.retX.toFixed(0)}, ${G.retY.toFixed(0)} px): la bala sale por ahí`);
ok(Math.abs(G.sacX) <= 18 * C.SACUDIDA_ARMA * 0.5 + 1e-9 && Math.abs(G.sacY) <= 18 * C.SACUDIDA_ARMA * 0.5, 'la sacudida va al arma, al 30 %');
settings.temblor = false; G.shake = 18; paso(1 / 60);
ok(G.sacX === 0 && G.sacY === 0, 'con "Temblor de pantalla" apagado: sin sacudida (disparos, granadas y zombis grandes)');
settings.temblor = true;
G.retroP = 0; G.retroY = 0; G.shake = 0;
const fuente = (await import('node:fs')).readFileSync(new URL('../../www/js/enemies.js', import.meta.url), 'utf8');
ok(!/cam\.c[xy]\s*\+=/.test(fuente), 'los pasos de los zombis grandes ya no mueven el mundo');

console.log('Me mareo (pausa)');
const scr = await imp('/js/screens.js');
settings.giro = '360'; settings.temblor = true; settings.comodo = false;
game.nuevaPartida(false); Z.mundo.frente = 0;
scr.meMareo();
ok(settings.giro === '90' && settings.temblor === false && settings.comodo === true && Z.mundo.arco === C.arcoAjuste('90'), 'un toque: 90° al frente ya en esta partida, sin temblor y con viñeta');
settings.giro = '120'; settings.temblor = true;

ok(errores.length === 0, `sin errores (${errores.length})`);
console.log(process.exitCode ? '\nFALLÓ' : '\nTODO BIEN');
process.exit(process.exitCode || 0);
