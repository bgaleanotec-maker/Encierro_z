// Puntería, recarga y ritmo: la mira sigue al celular sin quedarse atrás ni temblar, la recarga a tiempo, el dedo que frena
// sobre un zombi, los últimos de la oleada que se apuran, los cuerpos que quedan y cómo acusan un tiro.
import { instalar, el } from './dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 400, H: 860, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
const R = new URL('../../www/js/', import.meta.url).href; await import(R + 'main.js');
const { G, aim, Z, paso } = globalThis.__juego, A = await import(R + 'aim.js'), Gm = await import(R + 'game.js'), Co = await import(R + 'armas3d/coreografia.js');
el('btnSolo').click(); for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 25));
const quieta = () => { Z.limpiar(); G.porGenerar = 0; G.oleadaActiva = false; G.entreT = -1; G.hp = 100; }, pasos = (s) => { for (let i = 0; i < Math.round(s * 60); i++) paso(1 / 60); };
quieta(); pasos(0.6);
// ---------------------------------------------------------------- recarga
const w = G.inv[0]; G.cur = 0; const T = Gm.tiempoRecarga(w), tarda = (toca) => { quieta(); w.cargador = 2; G.recargaT = -1; Gm.recargar(); let s = 0, ya = false; while (G.recargaT >= 0 && s < 5) { if (!ya && toca !== null && G.recargaT / T >= toca) { Gm.recargar(); ya = true; } paso(1 / 60); s += 1 / 60; } return s; };
const normal = tarda(null), justa = tarda(0.48), antes = tarda(0.25), tarde = tarda(0.8);
ok(Math.abs(normal - T) < 0.05 && w.cargador === w.def.cargador, `recarga normal: ${normal.toFixed(2)} s`);
ok(justa < normal * 0.72, `tocar otra vez en lo dorado la termina antes: ${justa.toFixed(2)} s`);
ok(Math.abs(antes - normal) < 0.03 && Math.abs(tarde - normal) < 0.03, 'fallar no castiga');
{ G.armasModo = 'guerra'; const m = G.modo; G.modo = { id: 'versus', guerra: true, hud() {} }; const g = tarda(0.48); G.modo = m; ok(Math.abs(g - normal) < 0.03, 'en Guerra no existe: todos recargan igual'); G.armasModo = 'zombis'; }
// ---------------------------------------------------------------- el dedo frena sobre un zombi
{ quieta(); aim.dragYaw = 0; aim.dragPitch = -0.1; paso(1 / 60); const e = Z.generar('walker', 0, 0, 4, 4); Object.assign(e, { a: aim.yaw, d: 4, entra: 0, atk: 99, aturdido: 9 }); paso(1 / 60); paso(1 / 60); const si = G.sobre; e.a = aim.yaw + 0.6; paso(1 / 60); paso(1 / 60); ok(si && !G.sobre, 'la mira sabe si está sobre un zombi: el dedo la mueve más despacio ahí y normal afuera'); }
// ---------------------------------------------------------------- final de la oleada
{ const corre = (n) => { quieta(); G.oleadaActiva = true; const l = []; for (let i = 0; i < n; i++) { const e = Z.generar('walker', 0, 0, 20, 20); Object.assign(e, { a: i * 0.2, d: 20, entra: 0, seed: 0.4, fase: 1 }); l.push(e); } const d0 = l[0].d; pasos(2); return d0 - l[0].d; };
  const uno = corre(1), cinco = corre(5); ok(uno > cinco * 1.4 && uno < cinco * 2.1, `los últimos de la oleada se apuran si están lejos: ${uno.toFixed(1)} m contra ${cinco.toFixed(1)} m en 2 s`); }
// ---------------------------------------------------------------- cómo acusa
ok(Co.golpeEn(0.05, 0.8) > 0.9 && Co.golpeEn(1.1, 1) === 0 && Co.golpeEn(0.35, 1) > Co.golpeEn(0.35, 0.1), 'acusa el tiro al instante, más tiempo con un arma pesada, y se recompone');
{ quieta(); const e = Z.generar('brute', 0, 0, 5, 5); Object.assign(e, { a: aim.yaw, d: 5, entra: 0, atk: 99 }); paso(1 / 60); Z.disparo(e.hx, e.hy, 1, 10, 0.05, { impacto() {} }); const z1 = e.re && e.re.zona, f1 = e.re.f; e.re = null; Z.disparo(e.sx, e.by0 + (e.by1 - e.by0) * 0.2, 1, 90, 0.35, { impacto() {} }); ok(z1 === 'cabeza' && e.re && e.re.zona === 'torso' && e.re.f > f1, 'recuerda dónde y con cuánta fuerza le dieron'); }
// ---------------------------------------------------------------- la mira y el celular
{ quieta(); const manda = (alpha) => globalThis._wl.deviceorientation.forEach((f) => f({ alpha, beta: 90, gamma: 0 }));
  { for (let i = 0; i < 30; i++) { manda(0); A.actualizarPunteria(1 / 60); } const y0 = aim.yaw; let atras = 0; for (let i = 1; i <= 40; i++) { manda(i * 2); A.actualizarPunteria(1 / 60); atras = Math.abs(Math.abs(A.wrap(aim.yaw - y0)) - i * 2 * Math.PI / 180); } const ms = atras / (120 * Math.PI / 180) * 1000;
    ok(ms < 34, `girando a 120° por segundo la mira queda ${ms.toFixed(0)} ms atrás (antes, 38)`);
    const base = 80; for (let i = 0; i < 60; i++) { manda(base); A.actualizarPunteria(1 / 60); } let mn = 9, mx = -9; for (let i = 0; i < 90; i++) { manda(base + 0.12 * Math.sin(i / 60 * 9 * 6.283)); A.actualizarPunteria(1 / 60); if (i > 30) { mn = Math.min(mn, aim.yaw); mx = Math.max(mx, aim.yaw); } } const queda = (mx - mn) / (0.24 * Math.PI / 180); ok(queda < 0.36, `quieto, pasa el ${Math.round(queda * 100)} % del temblor de la mano`); } }
process.exit(process.exitCode || 0);
