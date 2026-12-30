// Cómo caen los zombis y los rivales en pleno combate (coreografia.js: CAIDAS). Una foto cada PASO segundos.
// GL=… ESC=casa xvfb-run -a node --expose-gc tools/guerra/escena.mjs $PWD/tools/armas3d/caidas.mjs salida · CASO=cabeza,torso… QUIEN=walker|runner|brute|soldado D=4
export default async (E) => {
  const { G, env, imp } = E, En = await imp('enemies.js'), Fi = await imp('armas3d/figuras.js'), Av = await imp('avatares.js'), { el } = await import(E.R + '/tests/juego/dom.mjs');
  await Fi.pedir('zombi'); Fi.prender(); el('btnSolo').click(); for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 30));
  G.cur = 2; G.cambioK = 1; G.porGenerar = 0; G.oleadaActiva = false; const D = +env.D || 4, QUIEN = env.QUIEN || 'walker', PASO = +env.PASO || 0.15, HASTA = +env.HASTA || 1.65;
  const casos = { cabeza: ['cabeza', 0.05], torso: ['torso', 0.05], brazo: ['brazo', 0.05], pierna: ['pierna', 0.05], magnum: ['torso', 0.7], magnumcab: ['cabeza', 0.7], granada: ['explosion', 1], golpe: ['golpe', 0.3] };
  let gente = []; const modo = { dibujar(ctx) { for (const f of gente) Av.maquetar(f, f.a, f.dist); Av.preparar(ctx, gente); for (const f of gente) Av.dibujar(ctx, f, f.o3); } };
  E.aim.dragYaw = 0; E.aim.dragPitch = -0.14; const VARIOS = (env.SEM || '0.13,0.42,0.71').split(',').map(Number);
  for (const c of (env.CASO || 'cabeza,torso,brazo,pierna,magnum,magnumcab,granada').split(',')) {
    const [zona, fuerza] = casos[c]; E.aim.dragYaw = 0; En.limpiar(); gente = []; G.modo = null;
    const n = Math.round(PASO * 60);
    const px = (k) => { for (let i = 0; i < k; i++) E.paso(1 / 60); };
    if (QUIEN === 'soldado') { G.modo = modo; gente = VARIOS.map((s, i) => ({ a: (i - 1) * 0.26, dist: D + i % 2, o3: { color: '#ef4444', nombre: ['Leo', 'Ana', 'Samuel'][i], hp: 100, frente: true, rel: +env.REL || 0, empuja: +env.REL || 0, vx: 0, vz: 0, lado: 1, flash: false, muerto: false, tm: 0, inv: false, t: 1, paso: 0, zona, fuerza, semilla: s * 9, empuja: +env.REL || 0 } })); }
    else VARIOS.forEach((s, i) => { const e = En.generar(QUIEN, 0, 0, 5, 5); Object.assign(e, { a: (i - 1) * 0.26, d: D + i % 2, atk: 99, bata: false, entra: 0, tilt: 0.05, seed: s, fase: 1 + i, aturdido: 9 }); });
    for (let k = 0; k < 8; k++) await E.cuadro(false);
    for (const f of gente) f.o3.muerto = true; for (const e of En.enemigos) { e.muerto = true; e.tm = 0; e.hp = 0; e.como = { zona, fuerza, ...(env.UX ? { ux: +env.UX, uz: +env.UZ } : {}) }; }
    for (let t = 0; t < HASTA; t += PASO) { px(n - 2); for (const f of gente) { f.o3.tm = t; f.o3.t += PASO; } await E.cuadro(); }
  }
};
