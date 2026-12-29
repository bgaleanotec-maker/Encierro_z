// node simplifica.mjs entrada.bin salida.bin triangulos   (formato: nv nt u32, posiciones f32, índices u32)
import { MeshoptSimplifier as S } from 'meshoptimizer';
import fs from 'node:fs';
const [, , ent, sal, max] = process.argv;
const b = fs.readFileSync(ent), h = new Uint32Array(b.buffer, b.byteOffset, 2), nv = h[0], nt = h[1];
const pos = new Float32Array(b.buffer.slice(b.byteOffset + 8, b.byteOffset + 8 + nv * 12));
const idx = new Uint32Array(b.buffer.slice(b.byteOffset + 8 + nv * 12, b.byteOffset + 8 + nv * 12 + nt * 12));
await S.ready;
const [fin, err] = S.simplify(idx, pos, 3, Number(max) * 3, 0.05, []);
const usados = new Map(), p2 = [], i2 = new Uint32Array(fin.length);
fin.forEach((v, i) => { if (!usados.has(v)) { usados.set(v, usados.size); p2.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } i2[i] = usados.get(v); });
const P = new Float32Array(p2);
fs.writeFileSync(sal, Buffer.concat([Buffer.from(new Uint32Array([P.length / 3, i2.length / 3]).buffer), Buffer.from(P.buffer), Buffer.from(i2.buffer)]));
console.log((err * S.getScale(pos, 3) * 1000).toFixed(3));
