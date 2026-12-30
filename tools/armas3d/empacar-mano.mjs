// La textura del guante, la piel y la manga, para todas las armas y el puño. node empacar-mano.mjs carpeta salida.glb
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTTextureAVIF } from '@gltf-transform/extensions';
import fs from 'node:fs';
const [, , T, sal] = process.argv, d = new Document(), buf = d.createBuffer();
d.getRoot().getAsset().generator = 'Encierro Z, tools/armas3d'; d.getRoot().getAsset().copyright = 'Diseño propio de Encierro Z'; d.createExtension(EXTTextureAVIF).setRequired(true);
const tex = (n) => d.createTexture('mano_' + n).setMimeType('image/avif').setImage(fs.readFileSync(`${T}/mano_${n}.avif`)), orm = tex('orm');
const m = d.createMaterial('mano').setBaseColorTexture(tex('color')).setNormalTexture(tex('normal')).setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setRoughnessFactor(1).setMetallicFactor(1);
const acc = (t, a) => d.createAccessor().setType(t).setArray(new Float32Array(a)).setBuffer(buf); // un triángulo, solo para que el lector traiga el material
d.createScene('mano').addChild(d.createNode('mano').setMesh(d.createMesh('mano').addPrimitive(d.createPrimitive().setAttribute('POSITION', acc('VEC3', [0, 0, 0, 1, 0, 0, 0, 1, 0])).setAttribute('TEXCOORD_0', acc('VEC2', [0, 0, 1, 0, 0, 1])).setMaterial(m))));
fs.writeFileSync(sal, await new NodeIO().registerExtensions([EXTTextureAVIF]).writeBinary(d)); console.log(fs.statSync(sal).size);
