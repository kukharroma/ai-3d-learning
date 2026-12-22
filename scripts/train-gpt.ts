/**
 * Тренує міні-GPT на src/engine/corpus.ts і пише ваги в public/models.
 * Запуск: npm run train:gpt   (кілька хвилин на Apple M4, без Python і GPU). Англійська модель: APP_LANG=en npm run train:gpt
 */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { mkdirSync, writeFileSync } from 'node:fs';
import { LANG } from '../src/i18n/lang.ts';
import { CORPUS } from '../src/engine/corpus.ts';
import { GPT, buildLayout, type GPTConfig } from '../src/engine/gpt.ts';
import { AdamW, initParams, lossAndGrad, type Sample } from '../src/engine/gptTrain.ts';
import { createRng, shuffle } from '../src/engine/rng.ts';
import { Tokenizer, trainBpe } from '../src/engine/tokenizer.ts';

interface Job { id: number; samples: Sample[]; train: boolean; seed: number }

if (!isMainThread) {
  const { cfg, pBuf, gBuf } = workerData as { cfg: GPTConfig; pBuf: SharedArrayBuffer; gBuf: SharedArrayBuffer };
  const params = new Float32Array(pBuf), grads = new Float32Array(gBuf);
  parentPort!.on('message', (job: Job) => {
    if (job.train) grads.fill(0);
    let loss = 0;
    const rng = createRng(job.seed);
    for (const s of job.samples) loss += lossAndGrad(cfg, params, job.train ? grads : null, s, job.train ? 0.1 : 0, rng);
    parentPort!.postMessage(loss);
  });
} else {
  const STEPS = Number(process.env.STEPS ?? 1200), BATCH = 32, LR = 3e-3, WORKERS = 8, VOCAB = 768;
  const rng = createRng(42);
  const texts = CORPUS.flatMap((t) => [...t.q, ...t.a]);
  const bpe = trainBpe(texts, VOCAB);
  const tok = new Tokenizer(bpe);
  const cfg: GPTConfig = { vocab: tok.size, dim: 96, layers: 4, heads: 4, ffn: 192, ctx: 160, ropeBase: 10000 };
  const { total } = buildLayout(cfg);

  const encode = (q: string, a: string): Sample => {
    const head = tok.encodeChat(q);
    const body = [...tok.encode(a), tok.id('<eos>')];
    // loss masking: питання модель лише читає, вчиться на відповіді (як у SFT)
    return { tokens: [...head, ...body], weights: [...head.map(() => 0), ...body.map(() => 1)] };
  };
  // Hold-out: останнє формулювання кожної теми з ≥3 питаннями модель не бачить під час навчання.
  const holdOut = process.env.FULL !== '1';
  const trainPairs: [string, string][] = [], valPairs: [string, string][] = [];
  for (const t of CORPUS)
    t.q.forEach((q, i) => {
      const val = holdOut && t.q.length >= 3 && i === t.q.length - 1;
      for (const a of t.a) (val ? valPairs : trainPairs).push([q, a]);
    });
  const augment = (q: string) => {
    if (rng() < 0.3) q = q.toLowerCase();
    if (rng() < 0.3) q = q.replace(/[?!.]+$/, '');
    return q;
  };
  const val = valPairs.map(([q, a]) => encode(q, a));
  const probe = trainPairs.filter((_, i) => i % 4 === 0).map(([q, a]) => encode(q, a));
  const answerTokens = (s: Sample[]) => s.reduce((n, x) => n + x.weights.slice(1).reduce((a, b) => a + b, 0), 0);
  console.log({ params: total, vocab: tok.size, train: trainPairs.length, val: val.length, tokens: answerTokens(trainPairs.map(([q, a]) => encode(q, a))) | 0 });

  const pBuf = new SharedArrayBuffer(total * 4);
  const params = new Float32Array(pBuf);
  params.set(initParams(cfg, rng));
  const workers = Array.from({ length: WORKERS }, () => {
    const gBuf = new SharedArrayBuffer(total * 4);
    return { g: new Float32Array(gBuf), w: new Worker(new URL(import.meta.url), { workerData: { cfg, pBuf, gBuf } }) };
  });
  const run = async (samples: Sample[], train: boolean, seed = 0) => {
    const parts: Sample[][] = workers.map(() => []);
    [...samples].sort((a, b) => b.tokens.length - a.tokens.length).forEach((s, i) => {
      const r = i % (2 * WORKERS);
      parts[r < WORKERS ? r : 2 * WORKERS - 1 - r].push(s);
    });
    const losses = await Promise.all(workers.map(({ w }, i) => new Promise<number>((res) => {
      w.once('message', res);
      w.postMessage({ id: i, samples: parts[i], train, seed: seed * 100 + i } satisfies Job);
    })));
    return losses.reduce((a, b) => a + b, 0) / answerTokens(samples);
  };

  const greedy = (q: string, max = 60) => {
    const model = new GPT(cfg, params.slice());
    const cache = model.createCache();
    let next = tok.encodeChat(q);
    const out: number[] = [];
    while (out.length < max) {
      const { logits } = model.forward(next, cache);
      let b = 0;
      for (let i = 1; i < logits.length; i++) if (logits[i] > logits[b]) b = i;
      if (b === tok.id('<eos>')) break;
      out.push(b);
      next = [b];
    }
    return tok.decode(out);
  };

  const opt = new AdamW(total);
  const grads = new Float32Array(total);
  const log: { step: number; train: number; val: number; lr: number }[] = [];
  const samplesLog: { step: number; text: string }[] = [];
  let queue: [string, string][] = [];
  const t0 = Date.now();
  let ema = 0;
  for (let step = 0; step <= STEPS; step++) {
    const warm = Math.min(1, (step + 1) / 80);
    const lr = LR * warm * (0.05 + 0.95 * 0.5 * (1 + Math.cos((Math.PI * step) / STEPS)));
    if (step % 40 === 0 || step === STEPS) {
      const [tr, va] = [await run(probe, false), val.length ? await run(val, false) : 0];
      log.push({ step, train: +tr.toFixed(4), val: +va.toFixed(4), lr: +lr.toFixed(6) });
      if (step % 200 === 0 || step === 40 || step === 80 || step === 120) {
        const text = greedy(CORPUS[0].q[0]);
        samplesLog.push({ step, text });
        console.log(step, tr.toFixed(3), va.toFixed(3), ((Date.now() - t0) / 1000) | 0, 's |', text);
      }
    }
    if (step === STEPS) break;
    if (queue.length < BATCH) queue = [...queue, ...shuffle(trainPairs, rng)];
    const batch = queue.splice(0, BATCH).map(([q, a]) => encode(augment(q), a));
    const l = await run(batch, true, step + 1);
    ema = step ? ema * 0.95 + l * 0.05 : l;
    const norm = answerTokens(batch);
    grads.fill(0);
    for (const { g } of workers) for (let i = 0; i < total; i++) grads[i] += g[i] / norm;
    let gn = 0;
    for (let i = 0; i < total; i++) gn += grads[i] ** 2;
    gn = Math.sqrt(gn);
    if (gn > 1) for (let i = 0; i < total; i++) grads[i] /= gn;
    opt.step(params, grads, lr);
  }

  const dir = LANG === 'en' ? 'public/models/en' : 'public/models';
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/mini-gpt.bin`, Buffer.from(params.slice().buffer));
  writeFileSync(`${dir}/mini-gpt.json`, JSON.stringify({ cfg, tokenizer: { vocab: bpe.vocab, merges: bpe.merges } }));
  writeFileSync(`${dir}/mini-gpt-log.json`, JSON.stringify({
    steps: STEPS, batch: BATCH, lr: LR, seconds: Math.round((Date.now() - t0) / 1000),
    trainPairs: trainPairs.length, valPairs: valPairs.length, log, samples: samplesLog, valQuestions: [...new Set(valPairs.map(([q]) => q))],
  }));
  const probes = LANG === 'en'
    ? ['Why is the sky blue?', 'Why is the sky so blue?', 'What is a token?', 'How does an LLM work?', 'What is Spring Boot?', 'Hello!', 'Why does a plane not fall?', 'What is quantum physics?']
    : ['Чому небо блакитне?', 'Чому небо таке блакитне?', 'Що таке токен?', 'Як працює LLM?', 'Що таке Spring Boot?', 'Привіт!', 'Чому літак не падає?', 'Що таке квантова фізика?'];
  for (const q of probes)
    console.log(q, '→', greedy(q));
  await Promise.all(workers.map(({ w }) => w.terminate()));
}
