// Armas dentro del juego: golpe cuerpo a cuerpo, casquillos en el piso, dibujo de todos los niveles y
// (si ya se aplicó docs/v2/armas/integracion.patch) subida de nivel, silenciador, recarga y Guerra.
// Uso: node tests/armas/juego.mjs
import { instalar, el, errores } from '../juego/dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 412, H: 780, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
const R = new URL('../../www/js/', import.meta.url).href;
await import(R + 'main.js');
const { G, aim, Z, paso } = globalThis.__juego;
const Gm = await import(R + 'game.js'), Gp = await import(R + 'armas/golpe.js'), N = await import(R + 'armas/niveles.js'), Fx = await import(R + 'fx.js'), Gun = await import(R + 'gun.js'), Wp = await import(R + 'weapons.js');
(await import(R + 'armas/calidad.js')).fijarCalidad(2);
const integrado = typeof Gm.prepararGolpe === 'function';
el('btnSolo').click();
for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 30));
if (!integrado) Gp.iniciarGolpe({ impacto: Gm.impactoZombi, puede: () => G.estado === 'juego' && !G.caido });
const p = (s) => { for (let i = 0; i < Math.round(s * 60); i++) { if (!integrado) Gp.actualizarGolpe(1 / 60, G.inv[G.cur].def.id, G.recargaT >= 0); paso(1 / 60); } };
const limpio = () => { Z.limpiar(); G.porGenerar = 0; G.oleadaActiva = false; G.entreT = -1; G.hp = 100; G.recargaT = -1; aim.dragYaw = 0; aim.dragPitch = -0.1; p(1.3); };
const zombi = (tipo, a, d) => { const e = Z.generar(tipo, 0, 0, 5, 5); e.a = a; e.d = d; e.entra = 0; e.atk = 9; return e; };
G.oleada = 6;

// ---------------------------------------------------------------- golpe
limpio();
ok(!Gp.botonVisible(), 'sin zombis cerca no hay botón de golpe');
let e = zombi('walker', 0, 4); p(0.05); ok(!Gp.botonVisible(), 'zombi a 4 m: todavía no');
e.d = 1.5; p(0.05); ok(Gp.botonVisible(), 'zombi a 1,5 m: aparece el botón');
e.a = 2.5; p(0.6); ok(!Gp.botonVisible(), 'si está a la espalda no sale (primero hay que voltear)');
limpio(); e = zombi('walker', 0, 1.2); p(0.05);
const hp = e.hp, puntos = G.puntos;
ok(Gp.golpear() === 'cachazo', 'con pistola da un cachazo');
ok(e.hp === hp, 'el daño llega cuando el golpe conecta, no al tocar');
const d0 = e.d; p(0.17); const d1 = e.d; p(0.3);
ok(e.hp < hp && d1 < d0 + 0.6 && e.d > d0 + 0.6, `quita ${hp - e.hp} de vida y lo empuja ${(e.d - d0).toFixed(1)} m sin saltos`);
ok(e.atk > 0.5 && e.aturdido > 0, 'lo aturde y le corta el ataque');
ok(Gp.golpear() === '', 'hay que esperar para el siguiente'); p(0.6);
e.d = 1.2; p(0.02); ok(Gp.golpear() === 'puno', 'el siguiente es con el puño'); p(1);
ok(G.puntos >= puntos, 'suma puntos si lo mata');
G.cur = 1; G.cambioK = 1; limpio(); const x1 = zombi('walker', -0.2, 1.3), x2 = zombi('runner', 0.3, 1.5); p(0.05);
ok(Gp.golpear() === 'culatazo', 'con escopeta da un culatazo'); p(0.4); ok(x1.hp < 60 && (x2.muerto || x2.hp < 40), 'el culatazo alcanza a dos');
limpio(); const br = zombi('brute', 0, 1.3); p(0.05); const b0 = br.d; Gp.golpear(); p(0.5); ok(br.d - b0 < 0.6 && br.hp < 220, `el bruto casi no se mueve (${(br.d - b0).toFixed(2)} m)`);
limpio(); e = zombi('walker', 0, 1.2); const w = G.inv[1]; w.cargador = 0; w.reserva = 20; G.fuegoCd = 0; p(0.1);
ok(G.recargaT > 0, 'recargando la escopeta');
const r0 = G.recargaT; ok(Gp.golpear() === 'patada', 'mientras recarga da una patada'); p(0.4);
ok(e.d > 2 && G.recargaT > r0 + 0.35, `la recarga sigue (${r0.toFixed(2)} → ${G.recargaT.toFixed(2)} s) y el zombi queda a ${e.d.toFixed(1)} m`);
limpio(); e = zombi('walker', 0, 1.2); e.hp = 10; const bajas = G.bajas; p(0.05); Gp.golpear(); p(0.4); ok(e.muerto && G.bajas === bajas + 1, 'puede rematar y cuenta como baja');
Gp.permitirGolpe(false); limpio(); zombi('walker', 0, 1.2); p(0.1); ok(!Gp.botonVisible() && Gp.golpear() === '', 'apagado en Guerra: ni botón ni golpe'); Gp.permitirGolpe(true);

// ---------------------------------------------------------------- dibujo y casquillos
limpio(); let mal = 0;
for (let i = 0; i < 4; i++) for (let n = 1; n <= 5; n++) {
  G.cur = i; G.cambioK = 1; G.recargaT = -1; const it = G.inv[i]; it.def = N.armaConNivel(Wp.WEAPONS[i], 'zombis', n); it.cargador = 5; it.reserva = 50;
  G.apuntando = n % 2 === 0; p(0.1);
  G.fuegoCd = 0; G.latch = false; G.gatillo = true; p(0.02); G.gatillo = false; p(0.1); G.recargaT = 0; p(0.3);
  const m = Gun.datosModelo(it.def.modelo); if (m.id !== Wp.WEAPONS[i].id || (n > 1 && m.piezas <= Gun.datosModelo(Wp.WEAPONS[i].id).piezas)) mal++;
}
ok(mal === 0, 'los 20 modelos (4 armas por 5 niveles) se dibujan y cada nivel agrega piezas');
G.apuntando = false; G.recargaT = -1; limpio(); Fx.limpiarFx(); G.cur = 0; G.inv[0].def = Wp.WEAPONS[0]; G.inv[0].cargador = 12;
for (let i = 0; i < 3; i++) { G.fuegoCd = 0; G.latch = false; G.gatillo = true; p(0.02); G.gatillo = false; p(0.1); }
ok(Fx.vainas().length === 3, 'cada tiro deja un casquillo'); p(1.6);
const ojo = (await import(R + 'world.js')).OJO;
ok(Fx.vainas().every((v) => Math.abs(v.y + ojo) < 0.02 && v.x > 0.2), 'caen al piso, a la derecha'); p(9); ok(Fx.vainas().length === 0, 'desaparecen a los nueve segundos');

// ---------------------------------------------------------------- unido al juego
if (integrado) {
  Gm.armasPara('zombis'); limpio();
  for (let k = 0; k < 200 && N.nivel('pistola') < 2; k++) Gm.impactoZombi(zombi('walker', 0, 6), false, true, 30, 'torso');
  ok(G.inv[0].def.nivel === 2 && /nivel 2/.test(el('aviso').textContent), `sube de nivel en plena partida: "${el('aviso').textContent}"`);
  for (let k = 0; k < 400; k++) N.sumarUso('pistola', false, true);
  Gm.armasPara('zombis'); ok(G.inv[0].def.silenciador && G.inv[0].cargador === 17, 'nivel 5 con silenciador y 17 balas');
  G.cur = 0; G.cambioK = 1; Gm.cambiarArma(0); ok(!G.inv[0].def.silenciador, 'tocar el arma en la mano quita el silenciador');
  Gm.armasPara('guerra'); ok(G.inv[0].def.dano === 34 && G.inv[0].cargador === 12, 'en Guerra vuelve a las cifras de todos');
  ok(el('btnGolpe') && !Gp.botonVisible(), 'en Guerra no hay golpe'); Gm.armasPara('zombis');
} else console.log('  · parche de integración sin aplicar: se omiten esas pruebas');
ok(errores.length === 0, `sin errores (${errores.length})`);
process.exit(process.exitCode || 0);
