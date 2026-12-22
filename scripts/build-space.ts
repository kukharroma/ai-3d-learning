/** Рахує 3D-карту слів для сцени RAG: t-SNE за косинусною відстанню. Запускати після train:embedder. */
import { readFileSync, writeFileSync } from 'node:fs';
import { cosine, Embedder } from '../src/engine/embedder.ts';
import { LANG } from '../src/i18n/lang.ts';
import { CLUSTERS } from '../src/engine/semantics.ts';
import { tsne } from '../src/engine/tsne.ts';

const dir = new URL(LANG === 'en' ? '../public/models/en/' : '../public/models/', import.meta.url);
const { scale } = JSON.parse(readFileSync(new URL('embedder.json', dir), 'utf8'));
const bin = readFileSync(new URL('embedder.bin', dir));
const e = Embedder.fromInt8(new Int8Array(bin.buffer, bin.byteOffset, bin.byteLength), scale);
const words = CLUSTERS.flatMap((c) => c.rows.flat().map((w) => ({ text: w.split('/')[0], cluster: c.id, vec: e.embed(w.split('/')[0]).vec })));
const t0 = performance.now(), pts = tsne((i, j) => 2 * (1 - cosine(words[i].vec, words[j].vec)), words.length);
// Перевірка: скільки з 5 найближчих сусідів на карті належать тому самому кластеру
let same = 0;
pts.forEach((p, i) => {
  const nb = pts.map((q, j) => [Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), j]).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, 5);
  same += nb.filter(([, j]) => words[j].cluster === words[i].cluster).length / 5 / pts.length;
});
const r = Math.max(...pts.map((p) => Math.hypot(...p)));
writeFileSync(new URL('space.json', dir), JSON.stringify(pts.map((p) => p.map((x) => +(x / r).toFixed(4)))));
console.log(`${words.length} слів, ${(performance.now() - t0).toFixed(0)} мс, сусіди з того самого кластера: ${(same * 100).toFixed(0)} %`);
