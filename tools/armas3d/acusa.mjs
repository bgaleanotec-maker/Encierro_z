// Cómo acusan un tiro que no los tumba: una fila por zona. QUIEN=walker|runner|brute|soldado F=0.8 D=3.2
// GL=… ESC=casa xvfb-run -a node --expose-gc tools/guerra/escena.mjs $PWD/tools/armas3d/acusa.mjs salida
export default async (E) => {
  const { G, env, imp } = E, En = await imp('enemies.js'), Fi = await imp('armas3d/figuras.js'), Av = await imp('avatares.js'), { el } = await import(E.R + '/tests/juego/dom.mjs');
  await Fi.pedir('zombi'); Fi.prender(); el('btnSolo').click(); for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 30));
  G.cur = 0; G.cambioK = 1; G.porGenerar = 0; G.oleadaActiva = false; const D = +env.D || 3.2, QUIEN = env.QUIEN || 'walker', F = +env.F || 0.8; let gente = [];
  const modo = { dibujar(ctx) { for (const f of gente) Av.maquetar(f, f.a, f.dist); Av.preparar(ctx, gente); for (const f of gente) Av.dibujar(ctx, f, f.o3); } };
  for (const zona of (env.CASO || 'cabeza,torso,brazo,pierna').split(',')) {
    En.limpiar(); gente = []; G.modo = null; E.aim.dragYaw = 0; E.aim.dragPitch = -0.2; let e;
    if (QUIEN === 'soldado') { G.modo = modo; gente = [{ a: 0, dist: D, o3: { color: '#ef4444', nombre: 'Leo', hp: 100, frente: true, rel: 0, vx: 0, vz: 0, lado: 1, flash: false, muerto: false, tm: 0, t: 1, paso: 0 } }]; }
    else { e = En.generar(QUIEN, 0, 0, 5, 5); Object.assign(e, { a: 0, d: D, atk: 99, bata: false, entra: 0, seed: 0.42, fase: 1 }); }
    for (let k = 0; k < 8; k++) await E.cuadro(false);
    const re = { zona, lado: 1, f: F, s: 0 }; if (e) { e.re = re; e.golpe = 0.22; e.golpeCab = zona === 'cabeza'; } else gente[0].o3.re = re;
    for (let n = 0; n < 12; n++) { if (e) e.aturdido = 1; else gente[0].o3.t += 1 / 15; await E.cuadro(false); await E.cuadro(); }
  }
};
