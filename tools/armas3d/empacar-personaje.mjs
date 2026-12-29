// Personaje con huesos, en un solo archivo: mallas, dos versiones con menos triángulos para lejos y otras pinturas.
// node empacar-personaje.mjs salida.glb trabajo [cabezaB=otro_trabajo cabezaC=... cabezaD=...]
//
// Cada malla lleva en sus índices las tres versiones seguidas; extras.lod dice dónde empieza y cuánto mide cada una.
// Las otras pinturas van como materiales sin usar ("pintura-oficina", "cabezaB-oficina"): el juego carga la que necesite.
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureAVIF, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier as S } from 'meshoptimizer';
import { quantize, prune } from '@gltf-transform/functions';
import fs from 'node:fs';
const [, , sal, T, ...extras] = process.argv;
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await S.ready;
const LOD = [[0.34, 0.012], [0.12, 0.03]]; // parte de los triángulos y error máximo (de la malla)
const d = new Document(), buf = d.createBuffer(), esc = d.createScene('personaje');
d.getRoot().getAsset().generator = 'Encierro Z, tools/armas3d'; d.getRoot().getAsset().copyright = 'Diseño propio de Encierro Z';
d.createExtension(EXTTextureAVIF).setRequired(true);
const pesoTex = {};
const tex = (dir, n, nombre) => { const b = fs.readFileSync(`${dir}/zombi_${n}.avif`); pesoTex[nombre] = b.length; return d.createTexture(nombre).setMimeType('image/avif').setImage(b); };
const acc = (tipo, arr) => d.createAccessor().setType(tipo).setArray(arr).setBuffer(buf);
let piel = null; const cuenta = {};

function sumar(dir, prefijo) {
  const { piezas, huesos } = JSON.parse(fs.readFileSync(dir + '/mallas.json'));
  if (!piel) {
    const nodos = huesos.map((h) => d.createNode(h.n)), inv = []; piel = d.createSkin('huesos');
    huesos.forEach((h, i) => {
      const q = h.padre < 0 ? [0, 0, 0] : huesos[h.padre].p;
      nodos[i].setTranslation([h.p[0] - q[0], h.p[1] - q[1], -(h.p[2] - q[2])]);
      (h.padre < 0 ? esc : nodos[h.padre]).addChild(nodos[i]); piel.addJoint(nodos[i]);
      inv.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -h.p[0], -h.p[1], h.p[2], 1);
    });
    piel.setInverseBindMatrices(acc('MAT4', new Float32Array(inv))).setSkeleton(nodos[0]);
  }
  const orm = tex(dir, 'orm', prefijo + 'orm'), normal = tex(dir, 'normal', prefijo + 'normal');
  const material = (n, color) => d.createMaterial(n).setBaseColorTexture(color).setNormalTexture(normal).setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setRoughnessFactor(1).setMetallicFactor(1);
  const base = tex(dir, 'color', prefijo + 'color'), mats = {};
  for (const f of fs.readdirSync(dir).filter((x) => /^zombi_color_.*\.avif$/.test(x))) { const v = f.slice(12, -5); d.createMaterial((prefijo || 'pintura') + '-' + v).setBaseColorTexture(tex(dir, 'color_' + v, (prefijo || 'pintura') + '-' + v)); }
  const grupos = new Map();
  for (const n in piezas) { const g = prefijo || piezas[n].malla || 'cuerpo'; if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push(n); }
  for (const [g, lista] of grupos) {
    let P = [], N = [], U = [], I = [], J = [], W = [];
    for (const n of lista) {
      const { nv, nt } = piezas[n], b = fs.readFileSync(`${dir}/${n}.uv`), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
      const f = new Float32Array(ab, 0, nv * 8), t = new Uint32Array(ab, nv * 32, nt * 3), j = new Uint8Array(ab, nv * 32 + nt * 12, nv * 4), w = new Uint8Array(ab, nv * 36 + nt * 12, nv * 4), o = P.length / 3;
      for (let i = 0; i < nv; i++) { P.push(f[i * 8], f[i * 8 + 1], -f[i * 8 + 2]); N.push(f[i * 8 + 3], f[i * 8 + 4], -f[i * 8 + 5]); U.push(f[i * 8 + 6], f[i * 8 + 7]); }
      for (const v of j) J.push(v); for (const v of w) W.push(v);
      for (let i = 0; i < nt; i++) I.push(o + t[i * 3], o + t[i * 3 + 2], o + t[i * 3 + 1]);
    }
    // orden bueno para la tarjeta gráfica y para comprimir
    const idx = new Uint32Array(I), [mapa, nv] = MeshoptEncoder.reorderMesh(idx, true, true);
    const pasa = (a, k, C) => { const r = new C(nv * k); for (let i = 0; i < mapa.length; i++) if (mapa[i] !== 0xffffffff) for (let c = 0; c < k; c++) r[mapa[i] * k + c] = a[i * k + c]; return r; };
    P = pasa(P, 3, Float32Array); N = pasa(N, 3, Float32Array); U = pasa(U, 2, Float32Array); J = pasa(J, 4, Uint8Array); W = pasa(W, 4, Uint8Array);
    const partes = [idx];
    for (const [k, err] of LOD) partes.push(S.simplifyWithAttributes(idx, P, 3, N, 3, [0.15, 0.15, 0.15], null, Math.max(12, Math.round(idx.length * k / 3) * 3), err, ['Permissive', 'Prune'])[0]);
    const lod = []; let ini = 0; for (const a of partes) { lod.push([ini, a.length]); ini += a.length; }
    const todo = new Uint16Array(ini); partes.forEach((a, i) => todo.set(a, lod[i][0]));
    const m = mats[g === 'equipo' ? 'equipo' : ''] || (mats[g === 'equipo' ? 'equipo' : ''] = material(g === 'equipo' ? 'equipo' : prefijo || 'base', base));
    const pr = d.createPrimitive().setAttribute('POSITION', acc('VEC3', P)).setAttribute('NORMAL', acc('VEC3', N)).setAttribute('TEXCOORD_0', acc('VEC2', U))
      .setAttribute('JOINTS_0', acc('VEC4', J)).setAttribute('WEIGHTS_0', acc('VEC4', W).setNormalized(true)).setIndices(acc('SCALAR', todo)).setMaterial(m);
    esc.addChild(d.createNode(g).setMesh(d.createMesh(g).addPrimitive(pr)).setSkin(piel).setExtras({ malla: g, lod }));
    cuenta[g] = lod.map((x) => x[1] / 3);
  }
}
sumar(T, '');
for (const extra of extras) sumar(extra.split('=')[1], extra.split('=')[0]);
await d.transform(quantize({ quantizePosition: 12, quantizeNormal: 8, quantizeTexcoord: 12, pattern: /^(POSITION|NORMAL|TEXCOORD)(_\d+)?$/, quantizationVolume: 'scene', cleanup: false }), prune({ propertyTypes: ['Accessor'], keepAttributes: true, keepSolidTextures: true }));
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureAVIF, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
fs.writeFileSync(sal, await io.writeBinary(d));
const tot = fs.statSync(sal).size;
console.log(JSON.stringify({ total: tot, geometria: tot - Object.values(pesoTex).reduce((a, b) => a + b, 0), triangulos: cuenta, texturas: pesoTex }));
