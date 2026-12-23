// Cámara: la abren y la sueltan camera.js (congelada, perdida), sistema.js (segundo plano), permisos.js (recuperar) y
// screens.js (menú, partida). Al azar y con aperturas lentas o fallidas: nunca dos abiertas a la vez, en partida y a la
// vista siempre termina encendida, y en el menú siempre termina apagada. Uso: node tests/guerra/cruce-camara.mjs
import { montar, ok, mod, el, espera } from '../android/comun.mjs';
const M = montar({ nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) }, responder: (p, m) => (m === 'enlace' ? { sala: '' } : m === 'estado' ? { camara: true, cierres: [], cierreWeb: 0 } : {}) });
let semilla = +process.argv[2] || 3; const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const vivas = new Set(); let maximo = 0, pedidas = 0;
navigator.mediaDevices = { getUserMedia: async () => {
  pedidas++; await espera(azar() * 25);
  if (azar() < 0.12) { const e = new Error('x'); e.name = 'NotReadableError'; throw e; }
  const oy = [], p = { label: 'camera2 0, facing back', readyState: 'live', stop() { p.readyState = 'ended'; vivas.delete(p); }, addEventListener(t, f) { oy.push(f); }, getSettings: () => ({}), quitar() { p.stop(); oy.forEach((f) => f()); } };
  vivas.add(p); maximo = Math.max(maximo, vivas.size);
  return { getTracks: () => [p], getVideoTracks: () => [p] };
} };
el('cam').play = async () => { await espera(azar() * 10); };
await mod('js/main.js');
const { G, nuevaPartida, salir, seguir } = await mod('js/game.js');
const C = await mod('js/camera.js'), P = await mod('js/crecimiento/permisos.js'), S = await mod('js/screens.js');
const { camara, salud, revisarSalud, ponerMuestreo } = C;
let firma = 1; ponerMuestreo(() => ({ luz: 0.4, firma }));
P.perm.explicadoSesion = true;
const v = el('cam'); let fallas = [], rondas = 0;
for (let i = 0; i < 1500; i++) {
  const x = azar(), jugando = G.estado === 'juego' || G.estado === 'pausa';
  if (x < 0.18) M.ocultar(!document.hidden);
  else if (x < 0.3) { if (jugando) { salir(); S.mostrar('pTitulo'); } else if (!document.hidden) { P.perm.rechazoSesion = false; camara.intentada = false; P.preparar(v); nuevaPartida(false); S.mostrar(null); } }
  else if (x < 0.4) { for (const p of vivas) p.quitar(); }
  else if (x < 0.5 && camara.activa && !document.hidden) { for (let k = 0; k < 7; k++) revisarSalud(v, 1); firma++; } // congelada
  else if (x < 0.55 && G.estado === 'pausa') { seguir(); S.mostrar(null); }
  else if (P.abierta()) P._ui()[jugando ? 'si' : 'no'].click();
  if (azar() < 0.6) await espera(azar() * 12);
  if (i % 25 === 24) { // se deja asentar y se mira
    if (document.hidden) M.ocultar(false);
    for (let k = 0; k < 40; k++) { await espera(15); if (P.abierta()) P._ui()[G.estado === 'titulo' ? 'no' : 'si'].click(); else if (G.estado !== 'titulo' && !camara.activa && P.avisoVisible()) P.activar(v); if (!camara.pidiendo && k > 4 && (camara.activa || G.estado === 'titulo')) break; }
    if (camara.perdida && !camara.activa && G.estado !== 'titulo') await espera(1100);
    await espera(60); rondas++;
    const juega = G.estado === 'juego' || G.estado === 'pausa';
    const bien = juega ? camara.activa && vivas.size === 1 && camara.stream && vivas.has(camara.stream.getVideoTracks()[0]) : !vivas.size && !camara.activa;
    if (!bien) fallas.push(`${i}: ${G.estado} activa=${camara.activa} vivas=${vivas.size} pidiendo=${camara.pidiendo} perdida=${camara.perdida} error=${camara.error} rechazo=${P.perm.rechazoSesion}`);
  }
}
ok(maximo === 1, `${pedidas} aperturas en 1500 sucesos al azar: nunca dos cámaras abiertas a la vez (máximo ${maximo})`);
ok(!fallas.length, `${rondas} veces asentado: en partida encendida, en el menú apagada ${fallas.slice(0, 5).join(' | ')}`);
process.exit(process.exitCode || 0);
