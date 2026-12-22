// Prueba de niveles de armas (www/js/armas-niveles.js): XP por impacto, baja y cabeza; umbrales; mejora por nivel
// (mira, cargador ampliado, silenciador, empuñadura, acabado); aviso al subir; nivel en la barra; guardado en el
// teléfono; y la regla de Guerra: solo cambia el aspecto (sin cargador ampliado ni menos retroceso).
// Capturas: docs/capturas/v2-armas-nivel0.png, v2-armas-nivel5.png (rifle) y v2-armas-escopeta5.png
// Uso: node tests/juego/v2-niveles.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { instalar, el, errores } from './dom.mjs';

const OUT = process.env.OUT ? process.env.OUT.replace(/\/?$/, '/') : new URL('../../docs/capturas/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const W = 1080, H = 1920;
const { view } = instalar({ W, H, url: 'http://localhost:8080/', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
const raiz = new URL('../../www/js/', import.meta.url).href;
await import(raiz + 'main.js');
const { G, aim, Z, paso } = globalThis.__juego;
const N = await import(raiz + 'armas-niveles.js');
const Gm = await import(raiz + 'game.js');
const Pm = await import(raiz + 'modos/poligono.js');
const pasos = (s) => { for (let i = 0, n = Math.round(s * 60); i < n; i++) paso(1 / 60); };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function png(n) { paso(1 / 60); await esperar(40); paso(1 / 60); writeFileSync(OUT + n, view.toBuffer('image/png')); }

// ---------------------------------------------------------------- reglas
N.reiniciarNiveles();
ok(N.nivel('pistola') === 0 && N.xp('pistola') === 0, 'arma nueva: nivel 0, sin XP');
ok(N.UMBRALES.length === 6 && N.MAX_NIVEL === 5 && N.MEJORAS.join() === 'mira,cargador,silenciador,empunadura,acabado', '5 niveles: mira, cargador, silenciador, empuñadura, acabado');
ok(N.sumar('pistola', 'impacto') === null && N.xp('pistola') === N.XP.impacto, `impacto: +${N.XP.impacto} XP`);
N.sumar('pistola', 'baja'); N.sumar('pistola', 'cabeza');
ok(N.xp('pistola') === N.XP.impacto + N.XP.baja + N.XP.cabeza, `baja +${N.XP.baja}, cabeza +${N.XP.cabeza}`);
let sube = null;
for (let i = 0; i < 20 && !sube; i++) sube = N.sumar('pistola', 'baja');
ok(sube && sube.nivel === 1 && sube.mejora === 'mira' && N.tiene('pistola', 'mira'), `a los ${N.UMBRALES[1]} XP sube a nivel 1 (${sube && sube.mejora})`);
ok(N.progreso('pistola') >= 0 && N.progreso('pistola') < 1, `avance al siguiente nivel ${(N.progreso('pistola') * 100).toFixed(0)} %`);
N.guardarYa();
const guardado = JSON.parse(localStorage.getItem('sv.armas.v1'));
ok(guardado.pistola && guardado.pistola.xp === N.xp('pistola'), 'se guarda en el teléfono');
N.recargarDatos();
ok(N.nivel('pistola') === 1, 'al volver a abrir sigue en nivel 1');

// ---------------------------------------------------------------- mejoras en juego (Zombis)
el('btnSolo').click();
for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await esperar(50);
pasos(0.3);
Z.limpiar(); G.porGenerar = 0; G.oleadaActiva = false; G.entreT = -1;
const pis = G.inv[0];
ok(pis.def.cargador === 12 && pis.def.id === 'pistola' && pis.def.nombre.length > 0, 'nivel 1: cargador normal (12), la definición hereda nombre e id');
N.ponerXp('pistola', N.UMBRALES[2]);
ok(pis.def.cargador === 18, `nivel 2: cargador ampliado 12 → ${pis.def.cargador}`);
G.inv[3].def; N.ponerXp('magnum', N.UMBRALES[2]);
ok(G.inv[3].def.cargador === 8 && G.inv[1].def.cargador === 6, 'magnum 6 → 8; la escopeta (nivel 0) sigue en 6');
pis.cargador = 3; pis.reserva = Infinity; G.recargaT = -1; G.cambioK = 1;
Gm.recargar(); pasos(1.4);
ok(pis.cargador === 18, `recargar llena el cargador ampliado (${pis.cargador})`);
N.ponerXp('pistola', N.UMBRALES[4]);
ok(N.factorRetroceso('pistola') < 1, `nivel 4: empuñadura, retroceso ×${N.factorRetroceso('pistola')}`);
// retroceso medido: subida de la cámara por tiro
function subida() {
  aim.dragYaw = 0; aim.dragPitch = 0; pasos(0.6);
  G.retroP = 0; G.retroY = 0; pis.cargador = 10; pis.racha = 0; G.fuegoCd = 0; G.latch = false;
  G.gatillo = true; paso(1 / 60); G.gatillo = false;
  return G.retroP;
}
const conEmp = subida();
const a4 = N.aspecto('pistola');
ok(a4.mira && a4.silenciador && a4.empunadura && !a4.acabado, 'nivel 4: mira + silenciador + empuñadura a la vista');
ok(G.flashT > 0 && G.flashT <= 0.02, `con silenciador el fogonazo es más corto (${(G.flashT * 1000).toFixed(0)} ms quedan; sin él, 50 ms)`);

// ---------------------------------------------------------------- regla de Guerra
G.modo = { id: 'versus' };
ok(Gm.enGuerra(), 'en Guerra (versus)');
ok(pis.def.cargador === 12 && G.inv[3].def.cargador === 6, 'Guerra: sin cargador ampliado (12 y 6)');
ok(N.factorRetroceso('pistola') === 1, 'Guerra: sin menos retroceso');
const sinEmp = subida();
ok(sinEmp > conEmp * 1.3, `Guerra: el arma patea como siempre (${sinEmp.toFixed(4)} vs ${conEmp.toFixed(4)} rad con empuñadura)`);
const aG = N.aspecto('pistola');
ok(aG.mira && aG.silenciador && aG.empunadura, 'Guerra: la mira, el silenciador y la empuñadura se ven igual (solo estilo)');
G.modo = { id: 'poligono' };
ok(!Gm.enGuerra() && pis.def.cargador === 18, 'Polígono: las mejoras sí cuentan');
G.modo = null;

// ---------------------------------------------------------------- XP jugando + aviso + barra
N.ponerXp('pistola', N.UMBRALES[1] - 1);
G.cur = 0; pis.cargador = 12;
const e = Z.generar('walker', 0, 0, 4, 4); e.a = 0; e.d = 4; e.entra = 0;
aim.dragYaw = 0; aim.dragPitch = Math.atan2(-1.6 + e.T.alto * 0.62, e.d); pasos(0.4); // al pecho: la cabeza se mueve y a veces el tiro no daba
const xp0 = N.xp('pistola');
G.gatillo = true; paso(1 / 60); G.gatillo = false; pasos(0.3);
ok(N.xp('pistola') > xp0, `disparar a un zombi da XP (+${N.xp('pistola') - xp0})`);
ok(/nivel 1/i.test(el('aviso').textContent), `aviso al subir: "${el('aviso').textContent}"`);

// ---------------------------------------------------------------- capturas del arma por nivel
Z.limpiar();
N.ponerXp('rifle', 0);
G.cur = 2; G.app = true; G.cambioK = 1; G.oleada = 5;
aim.dragYaw = 0; aim.dragPitch = -0.05; pasos(0.5);
await png('v2-armas-nivel0.png');
N.ponerXp('rifle', N.UMBRALES[5]);
pasos(0.3);
await png('v2-armas-nivel5.png');
G.cur = 1; N.ponerXp('escopeta', N.UMBRALES[5]); G.cambioK = 1; pasos(0.4);
await png('v2-armas-escopeta5.png');
N.reiniciarNiveles();
ok(errores.length === 0, `sin errores (${errores.length})`);
process.exit();
