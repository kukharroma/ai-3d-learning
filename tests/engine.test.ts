import { describe, expect, it } from 'vitest';
import { cumulativeInput, fitContext, type Segment } from '../src/engine/context';
import { ALL_RULES, cleanDoc, deduplicate, jaccard, packBlocks, RAW_DOCS, shingles } from '../src/engine/dataprep';
import { BYTES, estimateMemory, floatBits, GIB, intBits, MODELS, quantize } from '../src/engine/memory';
import { diagnose, makeDataset, MLP, type Activation } from '../src/engine/mlp';
import { descend, landscape, landscapeGrad } from '../src/engine/optim';
import { chunkText } from '../src/engine/rag';
import { createRng, gaussian } from '../src/engine/rng';
import { distribution, sampleToken } from '../src/engine/sampling';
import { makeRequests, schedule } from '../src/engine/serving';
import { Tokenizer, trainBpe } from '../src/engine/tokenizer';
import { tsne } from '../src/engine/tsne';
import { beatsFor, checkPolicy, GATE, PLAN, projectAt } from '../src/scenes/agents/scenario';
import { PRESETS, useLab } from '../src/scenes/training/lab';

describe('tokenizer', () => {
  const texts = ['мама мила раму', 'мама мала маму', 'рама мала раму'];
  const data = trainBpe(texts, 400), tok = new Tokenizer(data);
  it('decode(encode(x)) = x, зокрема для слів поза корпусом', () => {
    for (const t of [...texts, 'зовсім нове слово', 'int x = 1;']) expect(tok.decode(tok.encode(t))).toBe(t);
  });
  it('перше злиття — найчастіша пара, частоти не зростають', () => {
    const counts = data.history.map((h) => h.count);
    expect([...counts].sort((a, b) => b - a)).toEqual(counts);
    expect(tok.encode('мама').length).toBeLessThan(4);
  });
});

describe('sampling', () => {
  const logits = Float32Array.from([2, 1, 0, -1, -2]);
  const sum = (d: ReturnType<typeof distribution>) => d.ranked.reduce((s, c) => s + c.final, 0);
  it('збігається з softmax, порахованим вручну', () => {
    const d = distribution(logits, { temperature: 1, topK: 0, topP: 1 });
    const z = [2, 1, 0, -1, -2].reduce((s, x) => s + Math.exp(x), 0);
    d.ranked.forEach((c, i) => expect(c.final).toBeCloseTo(Math.exp(2 - i) / z, 6));
  });
  it('Top-K, Top-P і температура роблять те, що обіцяють', () => {
    expect(distribution(logits, { temperature: 1, topK: 2, topP: 1 }).kept).toBe(2);
    expect(distribution(logits, { temperature: 1, topK: 0, topP: 0.8 }).kept).toBe(2); // 0.636 + 0.234
    const e = (temperature: number) => distribution(logits, { temperature, topK: 0, topP: 1 }).entropy;
    expect(e(0.5)).toBeLessThan(e(1)); expect(e(1)).toBeLessThan(e(2));
    expect(distribution(logits, { temperature: 0, topK: 0, topP: 1 }).ranked[0].final).toBe(1);
    expect(sum(distribution(logits, { temperature: 1.3, topK: 4, topP: 0.9 }))).toBeCloseTo(1, 9);
  });
  it('частоти вибору сходяться до розподілу', () => {
    const d = distribution(logits, { temperature: 1, topK: 3, topP: 1 }), rng = createRng(5), n = 20000, hits = [0, 0, 0];
    for (let i = 0; i < n; i++) hits[sampleToken(d, rng).rank]++;
    hits.forEach((h, i) => expect(Math.abs(h / n - d.ranked[i].final)).toBeLessThan(0.015));
  });
});

describe('навчальна мережа', () => {
  it.each<Activation>(['tanh', 'relu', 'sigmoid'])('backprop збігається з чисельним градієнтом: %s', (act) => {
    const net = new MLP([5, 4], act, 3), pts = makeDataset('moons', 12, 0.1, 2);
    net.trainBatch(pts, { lr: 0, batchSize: 12, optimizer: 'sgd', weightDecay: 0 });
    for (const [w, g] of [...net.W.map((x, i) => [x, net.gW[i]]), ...net.b.map((x, i) => [x, net.gb[i]])]) for (let i = 0; i < w.length; i++) {
      const at = w[i], h = 1e-5;
      w[i] = at + h; const a = net.evaluate(pts).loss;
      w[i] = at - h; const b = net.evaluate(pts).loss;
      w[i] = at;
      expect(Math.abs(g[i] - (a - b) / (2 * h))).toBeLessThan(1e-5);
    }
  });
  it.each(PRESETS.map((p) => [p.id, p]))('готовий експеримент «%s» справді показує обіцяне', (id, p) => {
    useLab.getState().configure(p.cfg, p.id);
    const seen = new Set<string>();
    for (let k = 0; k < 40; k++) { useLab.getState().advance(100); seen.add(useLab.getState().diag); }
    const { hist, epoch } = useLab.getState(), first = hist[0], last = hist[hist.length - 1];
    if (id === 'good') expect(seen).toContain('good');
    if (id === 'under') { expect(seen).toContain('underfit'); expect(last.train).toBeGreaterThan(0.45); }
    if (id === 'over') { expect(seen).toContain('overfit'); expect(last.val).toBeGreaterThan(last.train * 1.6); }
    if (id === 'biglr') { const d = hist.slice(1).map((h, i) => h.train - hist[i].train); expect(d.filter((x) => x > 0.01).length).toBeGreaterThan(5); }
    if (id === 'smalllr') { const at = hist.find((h) => h.epoch >= Math.min(200, epoch))!; expect(at.train).toBeGreaterThan(first.train * 0.8); }
  });
  it('діагноз розрізняє криві', () => {
    expect(diagnose(100, NaN, 1, 1)).toBe('diverged');
    expect(diagnose(100, 0.05, 0.6, 0.3)).toBe('overfit');
    expect(diagnose(200, 0.6, 0.62, 0.6)).toBe('underfit');
  });
});

describe('оптимізатори', () => {
  it('градієнт поверхні збігається з чисельним', () => {
    for (const [x, y] of [[-2.8, 2.2], [0.4, -1], [2, 0.3]]) {
      const h = 1e-6, g = landscapeGrad(x, y);
      expect(g[0]).toBeCloseTo((landscape(x + h, y) - landscape(x - h, y)) / (2 * h), 5);
      expect(g[1]).toBeCloseTo((landscape(x, y + h) - landscape(x, y - h)) / (2 * h), 5);
    }
  });
  it('SGD застрягає в ямі, momentum її проскакує, завеликий крок розбігається', () => {
    const end = (o: 'sgd' | 'momentum') => descend(o, [-2.8, 2.2], 0.1, 160).path.at(-1)!.loss;
    expect(end('sgd')).toBeGreaterThan(0.5); expect(end('momentum')).toBeLessThan(0.05);
    expect(descend('sgd', [-2.8, 2.2], 1.6, 160).diverged).toBe(true);
  });
});

describe('числа й пам’ять', () => {
  it('біти збігаються з IEEE 754', () => {
    expect(floatBits(1, 'FP32')).toMatchObject({ sign: '0', exp: '01111111', value: 1 });
    expect(floatBits(-2, 'FP16')).toMatchObject({ sign: '1', exp: '10000', frac: '0000000000', value: -2 });
    expect(floatBits(0.1, 'FP16').value).toBe(0.0999755859375);
    expect(floatBits(0.1, 'BF16').value).toBe(0.10009765625);
    expect(floatBits(1e6, 'FP16').value).toBe(Infinity);
    expect(floatBits(6e-8, 'FP16').value).toBeCloseTo(2 ** -24, 12);
  });
  it('INT-коди в межах діапазону й у доповненні до двох', () => {
    expect(intBits(-1, 8)).toMatchObject({ code: -127, bits: '10000001', value: -1 });
    expect(intBits(9, 4).code).toBe(7);
  });
  it('квантизація: похибка не більша за пів кроку й росте зі зменшенням біт', () => {
    const rng = createRng(1), x = Float32Array.from({ length: 256 }, () => gaussian(rng));
    const q = quantize(x, 8, 256), step = Math.max(...x.map(Math.abs)) / 127;
    q.out.forEach((v, i) => expect(Math.abs(v - x[i])).toBeLessThanOrEqual(step / 2 + 1e-6));
    expect(quantize(x, 4).rmse).toBeGreaterThan(quantize(x, 8).rmse * 5);
  });
  it('калькулятор: 7B у FP16 — 13 ГіБ ваг, KV росте лінійно з контекстом і batch', () => {
    const model = MODELS.find((m) => m.name.startsWith('7B'))!, base = { model, precision: 'FP16', context: 4096, batch: 1, kvPrecision: 'FP16', mode: 'inference' } as const;
    const r = estimateMemory(base);
    expect(r.weights).toBe(model.params * BYTES.FP16);
    expect(r.weights / GIB).toBeGreaterThan(12); expect(r.weights / GIB).toBeLessThan(15);
    expect(estimateMemory({ ...base, context: 8192, batch: 2 }).kv).toBe(r.kv * 4);
    expect(r.total).toBeCloseTo(r.weights + r.kv + r.overhead, 0);
    expect(MODELS.map((m) => Math.round(m.params / 1e9))).toHaveLength(7);
  });
});

describe('контекст', () => {
  const seg = (id: number, kind: Segment['kind'], tokens: number): Segment => ({ id, kind, label: String(id), tokens });
  const s = [seg(1, 'system', 100), seg(2, 'user', 300), seg(3, 'assistant', 300), seg(4, 'user', 300)];
  it('error, truncate і compact тримають обіцянки', () => {
    expect(fitContext(s, 2000, 500, 'truncate')).toMatchObject({ used: 1000, error: false, overflow: 0 });
    expect(fitContext(s, 1000, 200, 'error')).toMatchObject({ error: true, overflow: 200 });
    const t = fitContext(s, 1000, 200, 'truncate');
    expect(t.dropped.map((x) => x.id)).toEqual([2]); expect(t.kept[0].kind).toBe('system'); expect(t.used).toBeLessThanOrEqual(t.budget);
    const c = fitContext(s, 1000, 200, 'compact');
    expect(c.summary!.tokens).toBeGreaterThan(0); expect(c.kept.at(-1)!.id).toBe(4); expect(c.used).toBeLessThanOrEqual(c.budget);
  });
  it('без стану на сервері вхід росте квадратично', () => expect(cumulativeInput([10, 10, 10])).toBe(60));
});

describe('підготовка даних', () => {
  it('фільтри маскують персональні дані й відкидають сміття', () => {
    const out = RAW_DOCS.map((d) => cleanDoc(d, ALL_RULES)), kept = out.filter((d) => !d.dropped);
    expect(kept.length).toBeGreaterThan(0); expect(kept.length).toBeLessThan(out.length);
    for (const d of kept) expect(d.clean).not.toMatch(/<[a-z]+>|@example/);
  });
  it('дедуплікація прибирає копії', () => {
    expect(jaccard(shingles('небо блакитне'), shingles('Небо, блакитне!'))).toBe(1);
    const docs = ['небо блакитне вдень', 'Небо блакитне вдень.', 'вода мокра завжди'].map((t, id) => ({ id, t }));
    expect(deduplicate(docs, (d) => d.t, 0.7).kept.map((d) => d.id)).toEqual([0, 2]);
  });
  it('пакування зменшує частку <pad> і не губить токенів', () => {
    const docs = [[5, 6, 7], [8, 9], [10, 11, 12, 13, 14]], p = packBlocks(docs, 8, 1, 0, true), n = packBlocks(docs, 8, 1, 0, false);
    expect(p.waste).toBeLessThan(n.waste);
    expect(p.blocks.flat().filter((x) => x > 1)).toEqual(docs.flat());
  });
});

describe('чанкінг, t-SNE, планувальник', () => {
  it('фрагменти покривають текст і перекриваються', () => {
    const w = Array.from({ length: 50 }, (_, i) => `w${i}`), c = chunkText(w.join(' '), 20, 5);
    expect(new Set(c.flatMap((x) => x.text.split(/\s+/)))).toEqual(new Set(w));
    expect(c[1].text.startsWith(c[0].text.split(' ').slice(-5).join(' '))).toBe(true);
  });
  it('t-SNE розводить дві групи', () => {
    const rng = createRng(4), pts = Array.from({ length: 40 }, (_, i) => Array.from({ length: 8 }, () => gaussian(rng) * 0.2 + (i < 20 ? 0 : 3)));
    const Y = tsne((i, j) => pts[i].reduce((s, x, k) => s + (x - pts[j][k]) ** 2, 0), 40, { perplexity: 8, iterations: 400 });
    let ok = 0;
    Y.forEach((a, i) => { let best = Infinity, at = 0; Y.forEach((b, j) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (i !== j && d < best) { best = d; at = j; } }); if (i < 20 === at < 20) ok++; });
    expect(ok).toBe(40);
  });
  it('continuous batching не повільніший за статичний, слоти не перетинаються', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = makeRequests(24, seed), a = schedule(r, 4, 'static'), b = schedule(r, 4, 'continuous');
      expect(b.total).toBeLessThanOrEqual(a.total); expect(b.utilization).toBeLessThanOrEqual(1);
      for (const x of b.slots) for (const y of b.slots) if (x.id < y.id && x.slot === y.slot) expect(x.end <= y.start || y.end <= x.start).toBe(true);
    }
  });
});

describe('агент', () => {
  it('guardrails: дозволити, запитати, заборонити', () => {
    const v = (tool: string, arg: string) => checkPolicy({ tool, arg }).verdict;
    expect(v('write_file', '/workspace/pom.xml')).toBe('allow');
    expect(v('write_file', '/workspace/../etc/passwd')).toBe('deny');
    expect(v('read_file', '/etc/passwd')).toBe('deny');
    expect(v('run_command', 'rm -rf /')).toBe('deny');
    expect(v('run_command', 'mvn test')).toBe('allow');
    expect(v('browser_open', 'https://docs.spring.io.evil.com/')).toBe('deny');
    expect(v('git_push', 'origin main')).toBe('ask');
  });
  it('сценарій сходиться в обох гілках: план виконано, тест виправлено', () => {
    for (const d of ['approved', 'rejected'] as const) {
      const beats = beatsFor(d), end = projectAt(beats, beats.length - 1);
      expect(GATE).toBeGreaterThan(0); expect(end.plan).toBeGreaterThanOrEqual(PLAN.length - 1);
      expect(end.files.some((f) => f.path.endsWith('.java'))).toBe(true);
      const log = end.log.join('\n');
      expect(log).toContain('[ERROR]'); expect(log.lastIndexOf('Failures: 0, Errors: 0')).toBeGreaterThan(log.lastIndexOf('[ERROR]'));
    }
  });
});
