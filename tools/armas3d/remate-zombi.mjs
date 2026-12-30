// Los remates de los zombis tal como salen jugando: tiempo lento, acercamiento, nombre y efectos. Una foto cada PASO s de reloj.
// GL=… ESC=casa xvfb-run -a node --expose-gc tools/guerra/escena.mjs $PWD/tools/armas3d/remate-zombi.mjs salida · CASO=estatua,mole… D=4
export default async (E) => {
  const { G, env, imp } = E, En = await imp('enemies.js'), Fi = await imp('armas3d/figuras.js'), Rz = await imp('remate-zombi.js'), { el } = await import(E.R + '/tests/juego/dom.mjs');
  await Fi.pedir('zombi'); Fi.prender(); el('btnSolo').click(); for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 30));
  const casos = { trompo: ['rifle', 'cabeza', 'walker'], volantin: ['escopeta', 'cabeza', 'walker'], portazo: ['escopeta', 'torso', 'walker'], campanazo: ['magnum', 'torso', 'runner'], punto: ['pistola', 'cabeza', 'walker'], barrida: ['pistola', 'pierna', 'runner'], cielo: ['rifle', 'explosion', 'walker'], estatua: ['magnum', 'cabeza', 'walker'], ceniza: ['rifle', 'torso', 'walker', 1], mole: ['rifle', 'torso', 'brute'] };
  const D = +env.D || 4, PASO = +env.PASO || 0.25, HASTA = +env.HASTA || 3, ids = { pistola: 0, escopeta: 1, rifle: 2, magnum: 3 };
  for (const c of (env.CASO || Object.keys(casos).join()).split(',')) {
    const [arma, zona, tipo, ult] = casos[c]; En.limpiar(); Rz.vaciar(); E.aim.dragYaw = 0; E.aim.dragPitch = -0.12; G.porGenerar = 0; G.oleadaActiva = false; G.entreT = -1; G.hp = 100;
    const i = G.inv.findIndex((w) => w && w.def.id === arma); G.cur = i < 0 ? ids[arma] : i; G.cambioK = 1;
    const e = En.generar(tipo, 0, 0, 5, 5); Object.assign(e, { a: 0.02, d: D, atk: 99, bata: false, entra: 0, tilt: 0.05, seed: +env.SEM || 0.42, fase: 1, aturdido: 9 });
    for (let k = 0; k < 6; k++) await E.cuadro(false);
    e.muerto = true; e.tm = 0; e.hp = 0; e.como = { zona, fuerza: 0.5 }; Rz.baja(e, { arma, zona, tipo, d: D, ultimo: !!ult || !!env.ULTIMO, solo: true });
    const n = Math.round(PASO * 60); for (let t = 0; t < HASTA; t += PASO) { for (let k = 0; k < n - 2; k++) E.paso(1 / 60); await E.cuadro(); }
  }
};
