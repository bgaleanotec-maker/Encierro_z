// Guerra con zombis: los rivales se pintan intercalados con los zombis según la distancia (enemies.js intercalar).
// Antes, los rivales iban siempre después de todos los zombis: uno lejano tapaba a un zombi cercano.
// Uso: node tests/guerra/intercalar.mjs
import { instalar, errores } from '../juego/dom.mjs';

const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const { view } = instalar({ W: 412, H: 860, url: 'http://localhost:8080/', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
const R = new URL('../../www/js/', import.meta.url).href;
await import(R + 'main.js');
const { G, aim, Z } = globalThis.__juego;
const Gm = await import(R + 'game.js');
const E = await import(R + 'enemies.js');

Gm.nuevaPartida(false);
G.estado = 'juego'; G.porGenerar = 0; G.oleadaActiva = false; G.entreT = -1;
Z.limpiar();
aim.dragYaw = 0; aim.dragPitch = 0; aim.yaw = 0; aim.pitch = 0;
for (const d of [3, 8, 14]) { const e = Z.generar('walker', 0, 0, d, d); e.a = 0; e.d = d; e.entra = 0; }
Gm.avanzar(1 / 60);
Z.maquetar();
const vistos = Z.enemigos.filter((e) => e.vis).length;
ok(vistos === 3, `tres zombis a la vista (${vistos})`);

const orden = [];
const antes = E.capaZombi.pintar;
E.capaZombi.pintar = (ctx, e) => { orden.push(['zombi', Math.round(e.d)]); return true; };
// rivales: misma medida de profundidad que los zombis (prof), de lejos a cerca
const prof = (d) => Z.enemigos.find((e) => Math.round(e.d) === d).prof;
const p3 = prof(3), p8 = prof(8), p14 = prof(14);
const rivales = [{ n: 'lejano', prof: p14 + (p14 - p8) }, { n: 'medio', prof: (p8 + p14) / 2 }, { n: 'cerca', prof: (p3 + p8) / 2 }];
E.intercalar.lista = rivales; E.intercalar.pintar = (ctx, f) => orden.push(['rival', f.n]); E.intercalar.hecho = false;
E.dibujar(view.getContext('2d'));
const txt = orden.map((x) => x[1]).join(' > ');
ok(txt === 'lejano > 14 > medio > 8 > cerca > 3', `de lejos a cerca: ${txt}`);
ok(E.intercalar.hecho === true, 'quedan marcados como pintados (el modo no los repite)');

// sin lista no se pinta ningún rival
orden.length = 0; E.intercalar.lista = null; E.intercalar.hecho = false;
E.dibujar(view.getContext('2d'));
ok(orden.every((x) => x[0] === 'zombi') && orden.length === 3 && !E.intercalar.hecho, 'sin rivales: solo zombis');
E.capaZombi.pintar = antes;
ok(!errores.length, `sin errores (${errores.length})`);
process.exit(process.exitCode || 0);
