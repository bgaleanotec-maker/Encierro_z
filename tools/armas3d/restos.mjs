// Los cuerpos que quedan en el piso en Zombis: tres caen, otro pasa entre ellos y la cámara gira. ESC=casa … escena.mjs $PWD/tools/armas3d/restos.mjs salida
export default async (E) => {
  const { G, imp } = E, En = await imp('enemies.js'), Fi = await imp('armas3d/figuras.js'), { el } = await import(E.R + '/tests/juego/dom.mjs');
  await Fi.pedir('zombi'); Fi.prender(); el('btnSolo').click(); for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 30));
  G.cur = 0; G.cambioK = 1; G.porGenerar = 0; G.oleadaActiva = false; En.limpiar(); E.aim.dragPitch = -0.1; E.aim.dragYaw = 0;
  const z = (a, d, seed) => Object.assign(En.generar('walker', 0, 0, 5, 5), { a, d, atk: 99, bata: false, entra: 0, seed, aturdido: 99 });
  const l = [z(-0.2, 6, 0.13), z(0.02, 7.5, 0.42), z(0.22, 6.5, 0.71)], vivo = z(0.0, 9.5, 0.3); vivo.aturdido = 0;
  for (let k = 0; k < 6; k++) await E.cuadro(false);
  l.forEach((e, i) => { e.muerto = true; e.tm = 0; e.hp = 0; e.como = { zona: ['torso', 'cabeza', 'brazo'][i], fuerza: 0.1 }; });
  for (let s = 0; s < 12; s++) { for (let k = 0; k < 9; k++) await E.cuadro(false); G.hp = 100; E.aim.dragYaw = s > 7 ? (s - 7) * 0.07 : 0; await E.cuadro(); }
  console.log('restos', En.cuantosRestos());
};
