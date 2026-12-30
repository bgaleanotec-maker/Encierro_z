// Une mallas y texturas en un GLB. node empacar.mjs trabajo salida.glb
// Las manos van sin textura: es la misma para todas y viaja una sola vez, en www/modelos/mano/mano.glb (empacar-mano.mjs).
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureAVIF, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { reorder, quantize, weld } from '@gltf-transform/functions';
import fs from 'node:fs';
const [, , T, sal] = process.argv;
const partes = JSON.parse(fs.readFileSync(T + '/partes.json')), mallas = JSON.parse(fs.readFileSync(T + '/mallas.json'));
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const d = new Document(), buf = d.createBuffer(), esc = d.createScene('arma');
d.getRoot().getAsset().generator = 'Encierro Z, tools/armas3d'; d.getRoot().getAsset().copyright = 'Diseño propio de Encierro Z';
d.createExtension(EXTTextureAVIF).setRequired(true);
const mats = {};
mats.mano = d.createMaterial('mano').setRoughnessFactor(1).setMetallicFactor(1);
for (const a of ['arma']) {
  const tex = (n) => d.createTexture(a + '_' + n).setMimeType('image/avif').setImage(fs.readFileSync(`${T}/${a}_${n}.avif`));
  mats[a] = d.createMaterial(a).setBaseColorTexture(tex('color')).setNormalTexture(tex('normal')).setRoughnessFactor(1).setMetallicFactor(1);
  const orm = tex('orm'); mats[a].setMetallicRoughnessTexture(orm).setOcclusionTexture(orm);
}
// las piezas que se mueven y se esconden juntas van en un solo dibujo
const grupos = new Map();
for (const n in partes) {
  const p = partes[n], g = p.mejora || (p.atlas === 'mano' ? (p.mueve === 'manoi' ? 'recarga' : p.apoyo ? 'apoyo' : 'mano') : p.mueve);
  if (!grupos.has(g)) grupos.set(g, { ...p, piezas: [] });
  grupos.get(g).piezas.push(n);
}
let tri = 0; const cuenta = {};
for (const [g, q] of grupos) {
  const P = [], N = [], U = [], I = [], C = [];
  for (const n of q.piezas) {
    const b = fs.readFileSync(`${T}/${n}.uv`), m = mallas[n], f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + m.nv * 32)), t = new Uint32Array(b.buffer.slice(b.byteOffset + m.nv * 32, b.byteOffset + m.nv * 32 + m.nt * 12));
    const o = P.length / 3, luz = `${T}/${n}.luz`; // sombra de contacto, por punto
    if (q.atlas === 'mano' && fs.existsSync(luz)) { const c = fs.readFileSync(luz); for (let i = 0; i < m.nv; i++) { const k = Math.round(c.readFloatLE(i * 4) * 255); C.push(k, k, k, 255); } }
    for (let i = 0; i < m.nv; i++) { P.push(f[i * 8], f[i * 8 + 1], -f[i * 8 + 2]); N.push(f[i * 8 + 3], f[i * 8 + 4], -f[i * 8 + 5]); U.push(f[i * 8 + 6], f[i * 8 + 7]); }
    for (let i = 0; i < m.nt; i++) I.push(o + t[i * 3], o + t[i * 3 + 2], o + t[i * 3 + 1]); // el espejo en z voltea las caras
  }
  const acc = (tipo, arr) => d.createAccessor().setType(tipo).setArray(arr).setBuffer(buf);
  const pr = d.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(U))).setIndices(acc('SCALAR', new Uint16Array(I))).setMaterial(mats[q.atlas]);
  if (C.length) pr.setAttribute('COLOR_0', acc('VEC4', new Uint8Array(C)).setNormalized(true));
  esc.addChild(d.createNode(g).setMesh(d.createMesh(g).addPrimitive(pr)).setExtras({ mueve: q.mueve, ...(q.mejora ? { mejora: q.mejora } : {}), ...(q.sin ? { sin: q.sin } : {}), ...(q.apoyo ? { apoyo: true } : {}) }));
  tri += I.length / 3; cuenta[g] = I.length / 3;
}
await d.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 13, quantizeNormal: 8, quantizeTexcoord: 12, quantizationVolume: 'scene' }));
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureAVIF, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
fs.writeFileSync(sal, await io.writeBinary(d));
const w = ['arma'].flatMap((a) => ['color', 'normal', 'orm'].map((n) => [a + '_' + n, fs.statSync(`${T}/${a}_${n}.avif`).size]));
const tot = fs.statSync(sal).size, tx = w.reduce((a, b) => a + b[1], 0);
console.log(JSON.stringify({ total: tot, texturas: tx, geometria: tot - tx, triangulos: tri, cuenta, w: Object.fromEntries(w) }));
