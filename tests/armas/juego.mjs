// Armas dentro del juego (tras unir la rama de armas a v2): golpe cuerpo a cuerpo, dibujo de las mejoras de
// nivel de armas-niveles.js, casquillos con física, silenciador que se quita, regla de Guerra, destello del
// disparo y el cruce con la munición ilimitada (el golpe sigue sirviendo con un zombi encima).
// Uso: node tests/armas/juego.mjs
import { instalar, el, errores } from '../juego/dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 412, H: 780, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
const R = new URL('../../www/js/', import.meta.url).href;
await import(R + 'main.js');
const { G, aim, Z, paso } = globalThis.__juego;
const Gm = await import(R + 'game.js'), Gp = await import(R + 'armas/golpe.js'), N = await import(R + 'armas-niveles.js'), Gun = await import(R + 'gun.js'), Wp = await import(R + 'weapons.js');
const FJ = await import(R + 'fisica-juego.js'), D = await import(R + 'armas/destello.js');
(await import(R + 'armas/calidad.js')).fijarCalidad(2);
D.ponerReloj(() => G.t * 1000); // los destellos se apagan con el tiempo del juego, no con el reloj de la máquina
N.reiniciarNiveles();
el('btnSolo').click();
for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 30));
const p = (s) => { for (let i = 0; i < Math.round(s * 60); i++) paso(1 / 60); };
const limpio = () => { Z.limpiar(); G.porGenerar = 0; G.oleadaActiva = false; G.entreT = -1; G.hp = 100; G.recargaT = -1; aim.dragYaw = 0; aim.dragPitch = -0.1; p(1.3); };
const zombi = (tipo, a, d) => { const e = Z.generar(tipo, 0, 0, 5, 5); e.a = a; e.d = d; e.entra = 0; e.atk = 9; return e; };
const tiro = () => { G.fuegoCd = 0; G.latch = false; G.gatillo = true; p(0.02); G.gatillo = false; };
G.oleada = 6; G.app = true;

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

// ---------------------------------------------------------------- munición ilimitada (paquete de 24 h) + golpe
G.cur = 0; G.cambioK = 1; limpio();
for (const it of G.inv) it.reserva = Infinity; // lo que hace la tienda con el paquete activo
e = zombi('walker', 0, 1.1); p(0.05);
ok(Gp.botonVisible() && Gp.golpear() === 'cachazo', 'con munición ilimitada y un zombi encima sale el golpe');
p(0.9); G.inv[0].cargador = 0; G.fuegoCd = 0; e = zombi('walker', 0, 1.1); e.hp = 200; p(0.1);
ok(G.recargaT >= 0 && Gp.golpear() === 'patada', 'con munición ilimitada, si toca recargar, la patada también sale');
p(1.5); ok(G.inv[0].reserva === Infinity && G.inv[0].cargador > 0, 'la reserva sigue infinita después de recargar');

// ---------------------------------------------------------------- dibujo de las mejoras por nivel y casquillos
limpio(); let mal = 0, piezas = '';
for (let i = 0; i < 4; i++) {
  const id = Wp.WEAPONS[i].id; let antes = 0;
  for (let n = 0; n <= 5; n++) {
    N.ponerXp(id, N.UMBRALES[n]);
    G.cur = i; G.cambioK = 1; G.recargaT = -1; const it = G.inv[i]; it.cargador = 5; it.reserva = 50;
    G.apuntando = n % 2 === 0; p(0.1); tiro(); p(0.1); G.recargaT = 0; p(0.3);
    const m = Gun.datosModelo(id, N.aspecto(id));
    if (m.id !== id || m.piezas < antes) mal++;
    antes = m.piezas;
  }
  piezas += `${id} ${Gun.datosModelo(id, null).piezas}→${antes}  `;
}
ok(mal === 0, `las 24 combinaciones (4 armas × niveles 0 a 5) se dibujan y ningún nivel quita piezas: ${piezas.trim()}`);
G.apuntando = false; G.recargaT = -1; limpio(); FJ.vaciar(); G.cur = 0; G.inv[0].cargador = 12;
for (let i = 0; i < 3; i++) { tiro(); p(0.1); }
ok(FJ.cuenta().casquillos === 3, 'cada tiro deja un casquillo con física (fisica-juego.js, sin duplicado en fx.js)');

// ---------------------------------------------------------------- destello del disparo
N.ponerXp('pistola', N.UMBRALES[2]); limpio(); G.cur = 0; G.inv[0].cargador = 12; p(0.5);
tiro(); ok(D.luzDisparo() > 0, `sin silenciador el disparo da luz en pantalla (${D.luzDisparo().toFixed(2)})`);
p(0.5); N.ponerXp('pistola', N.UMBRALES[3]); p(0.1); tiro();
ok(D.luzDisparo() === 0 && N.silenciadorPuesto('pistola'), 'con silenciador no hay destello');

// ---------------------------------------------------------------- unido al juego
N.ponerXp('pistola', N.UMBRALES[1] - 1); limpio(); G.cur = 0; G.inv[0].cargador = 12;
for (let k = 0; k < 5 && N.nivel('pistola') < 1; k++) Gm.impactoZombi(zombi('walker', 0, 6), false, true, 30, 'torso');
ok(N.nivel('pistola') === 1 && /nivel 1/i.test(el('aviso').textContent), `sube de nivel en plena partida: "${el('aviso').textContent}"`);
N.ponerXp('pistola', N.UMBRALES[5]); G.inv[0].cargador = 18; p(0.1);
ok(G.inv[0].def.cargador === 18 && N.silenciadorPuesto('pistola'), 'nivel 5: 18 balas y silenciador puesto');
G.cur = 0; G.cambioK = 1; G.recargaT = -1; Gm.cambiarArma(0); p(0.05);
ok(!N.silenciadorPuesto('pistola') && /silenciador quitado/i.test(el('aviso').textContent), 'tocar el arma en la mano quita el silenciador');
p(0.5); tiro(); ok(D.luzDisparo() > 0, 'sin silenciador vuelve el destello');
Gm.cambiarArma(0); ok(N.silenciadorPuesto('pistola'), 'y otro toque lo vuelve a poner');
G.modo = { id: 'versus' }; limpio(); zombi('walker', 0, 1.2); p(0.1);
ok(G.inv[0].def.cargador === 12 && !Gp.botonVisible() && Gp.golpear() === '', 'en Guerra: 12 balas como todos, sin botón ni golpe');
G.modo = null; p(0.1);
limpio(); zombi('walker', 0, 1.2); p(0.1); ok(Gp.botonVisible(), 'de vuelta en Zombis el botón aparece');
N.reiniciarNiveles();
ok(errores.length === 0, `sin errores (${errores.length})`);
process.exit(process.exitCode || 0);
