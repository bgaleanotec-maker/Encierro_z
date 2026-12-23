// Une las piezas de un personaje en una sola malla con huesos. node empacar-personaje.mjs trabajo salida.glb
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { reorder, quantize, weld } from '@gltf-transform/functions';
import fs from 'node:fs';
const [, , T, sal] = process.argv;
const { piezas, huesos } = JSON.parse(fs.readFileSync(T + '/mallas.json'));
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const d = new Document(), buf = d.createBuffer(), esc = d.createScene('personaje');
d.getRoot().getAsset().generator = 'Encierro Z, tools/armas3d'; d.getRoot().getAsset().copyright = 'Diseño propio de Encierro Z';
d.createExtension(EXTTextureWebP).setRequired(true);
const tex = (n) => d.createTexture(n).setMimeType('image/webp').setImage(fs.readFileSync(`${T}/zombi_${n}.webp`));
const orm = tex('orm'), mat = d.createMaterial('zombi').setBaseColorTexture(tex('color')).setNormalTexture(tex('normal')).setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setRoughnessFactor(1).setMetallicFactor(0);
const P = [], N = [], U = [], I = [], J = [], W = [];
for (const n in piezas) {
  const { nv, nt } = piezas[n], b = fs.readFileSync(`${T}/${n}.uv`), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
  const f = new Float32Array(ab, 0, nv * 8), t = new Uint32Array(ab, nv * 32, nt * 3), j = new Uint8Array(ab, nv * 32 + nt * 12, nv * 4), w = new Uint8Array(ab, nv * 36 + nt * 12, nv * 4), o = P.length / 3;
  for (let i = 0; i < nv; i++) { P.push(f[i * 8], f[i * 8 + 1], -f[i * 8 + 2]); N.push(f[i * 8 + 3], f[i * 8 + 4], -f[i * 8 + 5]); U.push(f[i * 8 + 6], f[i * 8 + 7]); }
  for (const v of j) J.push(v); for (const v of w) W.push(v);
  for (let i = 0; i < nt; i++) I.push(o + t[i * 3], o + t[i * 3 + 2], o + t[i * 3 + 1]);
}
const acc = (tipo, arr) => d.createAccessor().setType(tipo).setArray(arr).setBuffer(buf);
const pr = d.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(U)))
  .setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(J))).setAttribute('WEIGHTS_0', acc('VEC4', new Uint8Array(W)).setNormalized(true)).setIndices(acc('SCALAR', new Uint16Array(I))).setMaterial(mat);
const nodos = huesos.map((h) => d.createNode(h.n)), piel = d.createSkin('huesos'), inv = [];
huesos.forEach((h, i) => {
  const q = h.padre < 0 ? [0, 0, 0] : huesos[h.padre].p;
  nodos[i].setTranslation([h.p[0] - q[0], h.p[1] - q[1], -(h.p[2] - q[2])]);
  (h.padre < 0 ? esc : nodos[h.padre]).addChild(nodos[i]); piel.addJoint(nodos[i]);
  inv.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -h.p[0], -h.p[1], h.p[2], 1);
});
piel.setInverseBindMatrices(acc('MAT4', new Float32Array(inv))).setSkeleton(nodos[0]);
esc.addChild(d.createNode('cuerpo').setMesh(d.createMesh('cuerpo').addPrimitive(pr)).setSkin(piel));
await d.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, pattern: /^(POSITION|NORMAL|TEXCOORD)(_\d+)?$/ }));
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
fs.writeFileSync(sal, await io.writeBinary(d));
const tx = ['color', 'normal', 'orm'].map((n) => fs.statSync(`${T}/zombi_${n}.webp`).size), tot = fs.statSync(sal).size;
console.log(JSON.stringify({ total: tot, texturas: tx, geometria: tot - tx.reduce((a, b) => a + b, 0), triangulos: I.length / 3, vertices: P.length / 3 }));
