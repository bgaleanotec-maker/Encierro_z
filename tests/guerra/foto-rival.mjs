// El rival sin 3D sale con fotos del soldado (guerra/foto-rival.js) y no con el muñeco dibujado: de pie, caminando,
// golpeado y cayendo. node tests/guerra/foto-rival.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { instalar } from '../juego/dom.mjs';
const W = new URL('../../www/', import.meta.url).pathname; let n = 0, mal = 0; const ok = (c, t) => { n++; if (!c) mal++; console.log(`${c ? '  ✓' : '  ✗'} ${t}`); };
instalar({ W: 412, H: 915, url: 'http://localhost:8080/' });
const F = await import(W + 'js/guerra/foto-rival.js'), Av = await import(W + 'js/avatares.js'), M = await import(W + 'js/world.js');
const J = JSON.parse(fs.readFileSync(W + 'modelos/fotos/combate.json', 'utf8')), kb = (f) => fs.statSync(W + 'modelos/fotos/' + f).size / 1024;
ok(kb('combate.avif') + kb('combate-color.webp') < 240, `las fotos pesan poco: ${Math.round(kb('combate.avif') + kb('combate-color.webp'))} KB`);
ok(J.boca.length === J.lados.length && J.boca.every((l) => l.length === J.pasos + 2 && l.every((b) => b.length === 2 && b.every(Number.isFinite))), 'cada foto sabe dónde está la boca del rifle');
ok(!fs.readFileSync(W + 'index.html', 'utf8').includes('foto-rival'), 'no se descarga al abrir el juego: solo en Guerra');

// un lienzo que anota qué cuadro de la hoja se usó
const pw = Math.round(J.pie.w * J.m), ph = Math.round(J.pie.h * J.m), ch = Math.round(J.cae.h * J.m), cw = Math.round(J.cae.w * J.m);
const hoja = { width: Math.max((J.pasos + 2) * pw, J.tm.length * cw), height: J.lados.length * ph + J.caidas.length * ch }, marca = { width: hoja.width / 2, height: hoja.height / 2 };
let celdas = [], lienzos = 0; const crear = document.createElement.bind(document);
document.createElement = (t) => { if (t !== 'canvas') return crear(t); lienzos++; const c = { width: 0, height: 0 }, g = { drawImage(i, x, y) { if (i === hoja) c.celda = [x, y]; }, fillRect() {} }; c.getContext = () => g; return c; };
let espejo = 1, trazos = 0, brillos = 0;
const ctx = { save() {}, restore() {}, translate() {}, scale(x) { espejo = x; }, drawImage(c, ...r) { celdas.push({ c: c.celda, r }); }, beginPath() { trazos++; }, fill() {}, stroke() {}, arc() {}, ellipse() {}, rect() {}, clip() {}, moveTo() {}, lineTo() {}, arcTo() {}, closePath() {}, fillRect() {}, strokeRect() {}, rotate() {}, fillText() {}, measureText: () => ({ width: 30 }), createRadialGradient: () => { brillos++; return { addColorStop() {} }; }, createLinearGradient: () => ({ addColorStop() {} }) };
M.ponerCamara(0, 0, 412, 915, 70 * Math.PI / 180, 0, 0);
const av = {}; let t = 1; const ver = (o) => { Av.maquetar(av, 0, 6); av.o3 = { color: '#ef4444', nombre: '', hp: 100, frente: true, rel: 0, vx: 0, vz: 0, lado: 1, flash: false, muerto: false, tm: 0, inv: false, t: (t += 0.02), paso: 0, golpe: false, senal: '', cub: 0, ...o }; celdas = []; trazos = brillos = 0; Av.dibujar(ctx, av, av.o3); return celdas[0] && [Math.round(celdas[0].c[0]), Math.round(celdas[0].c[1])]; };
ok(!ver({}) && trazos > 5, 'mientras llegan las fotos sigue el dibujo de siempre');
const falla = await F.cargar({ imagen: async () => { throw new Error('sin red'); }, texto: async () => JSON.stringify(J) }); ok(falla === false && !Av.capaAvatar.foto, 'si no llegan, no pasa nada');
ok(await F.cargar({ imagen: async (u) => (/color/.test(u) ? marca : hoja), texto: async () => JSON.stringify(J) }), 'y se pueden volver a pedir');
let c = ver({}); ok(c && c.join() === '0,0' && trazos === 0, `de pie y de frente: la foto, sin el muñeco (${c})`);
{ const r = celdas[0].r; ok(Math.abs(r[2] - J.pie.w * av.u) < 0.01 && Math.abs(r[3] - J.pie.h * av.u) < 0.01, 'a la medida del rival: donde se ve es donde se le da'); }
const pasos = new Set(); for (let i = 0; i < 12; i++) pasos.add(ver({ vx: 1.5, paso: i / 12 })[0] / pw); ok(pasos.size === J.pasos && !pasos.has(0), `caminando pasan ${pasos.size} fotos`);
c = ver({ rel: 1.4 }); const e1 = espejo; ver({ rel: -1.4 }); ok(c[1] === 2 * ph && e1 === 1 && espejo === -1, 'de perfil apunta hacia donde mira');
ok(ver({ rel: 3.1 })[1] === (J.lados.length - 1) * ph, 'de espaldas se ve la espalda');
ver({}); c = ver({ hp: 60 }); ok(c[0] === (J.pasos + 1) * pw, 'al recibir un tiro se dobla'); t += 0.3; ok(ver({ hp: 60 })[0] === 0, 'y se repone');
ver({ hp: 60, flash: true }); ok(brillos > 0, 'su disparo se ve en la boca del rifle');
const cae = [0, 0.2, 0.33, 0.55].map((tm) => ver({ hp: 0, muerto: true, tm })); ok(cae.every((x, i) => x[0] === i * cw && x[1] === J.lados.length * ph), 'al morir cae en cuatro fotos');
ok(!ver({ hp: 0, muerto: true, tm: 1.2 }), 'y se desvanece');
const l0 = lienzos; for (let k = 0; k < 3; k++) for (let i = 0; i < 60; i++) ver({ vx: 1, paso: i / 6, rel: (i % 7) - 3, color: ['#ef4444', '#3b82f6', '#22c55e'][k] }); ok(lienzos <= 32, `guarda pocas fotos coloreadas (${lienzos})`);
const l1 = lienzos; for (let i = 0; i < 60; i++) ver({}); ok(lienzos === l1, 'quieto no vuelve a hacerlas');
Av.capaAvatar.pintar = () => true; ok(!ver({}), 'si hay 3D, manda el 3D'); Av.capaAvatar.pintar = null;
Av.capaAvatar.foto = () => { throw new Error('x'); }; ver({}); ok(Av.capaAvatar.foto === null && trazos > 5, 'si una foto falla, vuelve el dibujo de siempre');
console.log(`${n - mal}/${n} bien`); process.exit(mal ? 1 : 0);
