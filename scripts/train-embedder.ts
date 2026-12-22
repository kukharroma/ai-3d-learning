/** Навчає модель ембедингів: косинус пари текстів має збігатися з цільовою подібністю. ~20 с. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { BUCKETS, cosine, DIM, Embedder, wordFeatures, words } from '../src/engine/embedder.ts';
import { LANG } from '../src/i18n/lang.ts';
import { DOCS } from '../src/engine/kb.ts';
import { createRng, gaussian } from '../src/engine/rng.ts';
import { CLUSTERS, EVAL_QUERIES, QUERIES } from '../src/engine/semantics.ts';
import { buildChunks, buildIvf, search } from '../src/engine/rag.ts';

interface Item { feats: { b: number; w: number }[]; tags: { c: string; row: number }[]; single: boolean; key: string }
const groupOf = Object.fromEntries(CLUSTERS.map((c) => [c.id, c.group]));

const feats = (text: string) => {
  const ws = words(text);
  return ws.flatMap((w) => { const f = wordFeatures(w); return f.map((b) => ({ b, w: 1 / f.length / ws.length })); });
};
const items: Item[] = [];
for (const c of CLUSTERS) c.rows.forEach((row, r) => row.forEach((entry) => {
  for (const form of entry.split('/')) items.push({ feats: feats(form), tags: [{ c: c.id, row: r }], single: true, key: entry });
}));
const texts = [...QUERIES, ...DOCS.flatMap((d) => [d.title, ...d.text.split(/(?<=[.!?])\s+/)].map((text) => ({ text, tags: d.tags })))];
for (const t of texts) items.push({ feats: feats(t.text), tags: t.tags.map((c) => ({ c, row: -1 })), single: false, key: t.text });
const usable = items.filter((i) => i.feats.length);

const tagSim = (a: Item['tags'][0], b: Item['tags'][0]) =>
  a.c === b.c ? (a.row === b.row ? 0.82 : 0.66) : groupOf[a.c] === groupOf[b.c] ? 0.22 : -0.05;
const target = (a: Item, b: Item) => {
  if (a.key === b.key) return a.single ? 0.95 : 1;
  let s = 0;
  for (const x of a.tags) s += Math.max(...b.tags.map((y) => tagSim(x, y)));
  let t = 0;
  for (const y of b.tags) t += Math.max(...a.tags.map((x) => tagSim(x, y)));
  return (s / a.tags.length + t / b.tags.length) / 2;
};

const rng = createRng(11);
const E = Float32Array.from({ length: BUCKETS * DIM }, () => gaussian(rng) * 0.25);
const m = new Float32Array(E.length), v = new Float32Array(E.length), g = new Float32Array(E.length);
const STEPS = 1800, B = 72;
const t0 = Date.now();
for (let step = 1; step <= STEPS; step++) {
  // половина batch — споріднені пари: беремо кілька кластерів цілком
  const batch: Item[] = [];
  const focus = [0, 1, 2, 3].map(() => CLUSTERS[Math.floor(rng() * CLUSTERS.length)].id);
  while (batch.length < B) {
    const it = usable[Math.floor(rng() * usable.length)];
    if (batch.length < B / 2 && !it.tags.some((t) => focus.includes(t.c))) continue;
    batch.push(it);
  }
  const U = batch.map((it) => { const u = new Float64Array(DIM); for (const f of it.feats) for (let i = 0; i < DIM; i++) u[i] += f.w * E[f.b * DIM + i]; return u; });
  const N = U.map((u) => Math.hypot(...u) + 1e-8);
  const dU = U.map(() => new Float64Array(DIM));
  let loss = 0;
  for (let a = 0; a < B; a++) for (let b = a + 1; b < B; b++) {
    let dot = 0;
    for (let i = 0; i < DIM; i++) dot += U[a][i] * U[b][i];
    const cos = dot / (N[a] * N[b]), tgt = target(batch[a], batch[b]);
    const w = tgt > 0.5 ? 4 : 1; // споріднених пар значно менше
    const diff = cos - tgt;
    loss += w * diff * diff;
    const k = (2 * w * diff) / (B * B / 2);
    for (let i = 0; i < DIM; i++) {
      dU[a][i] += k * (U[b][i] / (N[a] * N[b]) - (cos * U[a][i]) / N[a] ** 2);
      dU[b][i] += k * (U[a][i] / (N[a] * N[b]) - (cos * U[b][i]) / N[b] ** 2);
    }
  }
  const touched = new Set<number>();
  batch.forEach((it, a) => { for (const f of it.feats) { touched.add(f.b); for (let i = 0; i < DIM; i++) g[f.b * DIM + i] += f.w * dU[a][i]; } });
  const lr = 0.02 * (1 - step / STEPS) + 0.001;
  for (const b of touched) for (let j = b * DIM; j < (b + 1) * DIM; j++) {
    m[j] = 0.9 * m[j] + 0.1 * g[j];
    v[j] = 0.99 * v[j] + 0.01 * g[j] * g[j];
    E[j] -= lr * (m[j] / (Math.sqrt(v[j]) + 1e-6) + 0.01 * E[j]);
    g[j] = 0;
  }
  if (step % 300 === 0) console.log(step, (loss / (B * B / 2)).toFixed(4), Math.round((Date.now() - t0) / 1000) + ' s');
}
// Бакети, яких не бачило навчання, обнуляємо: невідомі слова не додають шуму
const used = new Set(usable.flatMap((i) => i.feats.map((f) => f.b)));
for (let b = 0; b < BUCKETS; b++) if (!used.has(b)) E.fill(0, b * DIM, (b + 1) * DIM);

const mx = E.reduce((a, x) => Math.max(a, Math.abs(x)), 0), scale = mx / 127;
const q = Int8Array.from(E, (x) => Math.round(x / scale));
const dir = LANG === 'en' ? 'public/models/en' : 'public/models';
mkdirSync(dir, { recursive: true });
writeFileSync(`${dir}/embedder.bin`, Buffer.from(q.buffer));
writeFileSync(`${dir}/embedder.json`, JSON.stringify({ dim: DIM, buckets: BUCKETS, used: used.size, scale, items: usable.length }));

const emb = Embedder.fromInt8(q, scale);
const chunks = buildChunks(DOCS, emb, 22, 5), ivf = buildIvf(chunks, 6);
for (const e of EVAL_QUERIES) {
  const { vec } = emb.embed(e.text);
  const { hits } = search(vec, chunks, ivf, 6, 3);
  console.log(hits[0].chunk.docId === e.doc ? 'OK ' : 'MISS', e.text, '→', hits.map((h) => `${h.chunk.docId}:${h.score.toFixed(2)}`).join(' '));
}
const c = (a: string, b: string) => console.log(a, '~', b, cosine(emb.embed(a).vec, emb.embed(b).vec).toFixed(2));
const PAIRS = LANG === 'en'
  ? [['cat', 'dog'], ['cat', 'tiger'], ['cat', 'Kafka'], ['PostgreSQL', 'Redis'], ['apple', 'pear'], ['PostgreSQL', 'rain']]
  : [['кіт', 'собака'], ['кіт', 'тигр'], ['кіт', 'Kafka'], ['PostgreSQL', 'Redis'], ['яблуко', 'груша'], ['котик', 'пес'], ['PostgreSQL', 'дощ']];
for (const [a, b] of PAIRS) c(a, b);
