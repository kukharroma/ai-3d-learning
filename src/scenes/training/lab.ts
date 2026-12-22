/** Лабораторія: справжнє навчання маленької мережі. Мережа мутабельна, `version` повідомляє React про зміни. */
import { tr } from '../../i18n/index.ts';
import { create } from 'zustand';
import { diagnose, makeDataset, MLP, type Activation, type DatasetKind, type Diagnosis, type Optimizer, type Point } from '../../engine/mlp';
import { createRng, shuffle } from '../../engine/rng';

export interface LabCfg { dataset: DatasetKind; n: number; noise: number; hidden: number[]; act: Activation; lr: number; batch: number; optimizer: Optimizer; wd: number }
export interface HistPoint { epoch: number; train: number; val: number }

export const PRESETS: { id: string; title: string; hint: string; cfg: LabCfg }[] = [
  { id: 'good', title: tr('Вдале навчання'), hint: tr('Проста задача, достатньо даних і нейронів. Обидві криві падають разом.'), cfg: { dataset: 'circles', n: 160, noise: 0.04, hidden: [6, 4], act: 'tanh', lr: 0.01, batch: 16, optimizer: 'adamw', wd: 0 } },
  { id: 'under', title: 'Underfitting', hint: tr('Два нейрони не можуть описати спіраль. Обидва loss залишаються високими, скільки не вчи.'), cfg: { dataset: 'spiral', n: 160, noise: 0.02, hidden: [2], act: 'tanh', lr: 0.03, batch: 16, optimizer: 'adamw', wd: 0 } },
  { id: 'over', title: 'Overfitting', hint: tr('Мало зашумлених точок і багато ваг. Train loss падає до нуля, а validation росте.'), cfg: { dataset: 'moons', n: 24, noise: 0.28, hidden: [8, 8], act: 'tanh', lr: 0.01, batch: 8, optimizer: 'adamw', wd: 0 } },
  { id: 'biglr', title: tr('Завеликий LR'), hint: tr('Кроки перестрибують мінімум, і loss скаче замість того, щоб падати.'), cfg: { dataset: 'circles', n: 160, noise: 0.04, hidden: [6, 4], act: 'relu', lr: 3, batch: 16, optimizer: 'sgd', wd: 0 } },
  { id: 'smalllr', title: tr('Замалий LR'), hint: tr('Напрям правильний, але кроки крихітні. За сотні епох мережа ледь зрушує.'), cfg: { dataset: 'circles', n: 160, noise: 0.04, hidden: [6, 4], act: 'tanh', lr: 0.001, batch: 16, optimizer: 'sgd', wd: 0 } },
];
export const VAL_N = 120;
export const GRID = 32;

interface Live {
  net: MLP; train: Point[]; val: Point[]; order: Point[]; cursor: number;
  /** Активації кожного нейрона на сітці GRID × GRID: maps[шар][нейрон] */
  maps: Float32Array[][];
}
interface S extends Live {
  cfg: LabCfg; preset: string | null; playing: boolean; version: number; epoch: number; step: number; batchLoss: number;
  hist: HistPoint[]; best: number; diag: Diagnosis; gradNorm: number; show: 'weights' | 'gradients';
  configure: (p: Partial<LabCfg>, preset?: string) => void;
  reset: () => void;
  set: (p: Partial<Pick<S, 'playing' | 'show'>>) => void;
  /** Один batch */
  stepBatch: () => void;
  /** Кілька епох за раз; викликає сцена щокадру */
  advance: (batches: number) => void;
}

function mapsOf(net: MLP, prev?: Float32Array[][]): Float32Array[][] {
  const maps = prev && prev.length === net.sizes.length && prev.every((l, i) => l.length === net.sizes[i]) ? prev : net.sizes.map((n) => Array.from({ length: n }, () => new Float32Array(GRID * GRID)));
  for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
    net.predict((c / (GRID - 1)) * 2.4 - 1.2, (r / (GRID - 1)) * 2.4 - 1.2);
    net.a.forEach((layer, l) => layer.forEach((v, i) => { maps[l][i][r * GRID + c] = v; }));
  }
  return maps;
}

function fresh(cfg: LabCfg) {
  const all = makeDataset(cfg.dataset, cfg.n + VAL_N, cfg.noise, 4), train = all.slice(0, cfg.n), val = all.slice(cfg.n);
  const net = new MLP(cfg.hidden, cfg.act, 7), a = net.evaluate(train), b = net.evaluate(val);
  return { net, train, val, order: train.slice(), cursor: 0, maps: mapsOf(net), epoch: 0, step: 0, batchLoss: a.loss, hist: [{ epoch: 0, train: a.loss, val: b.loss }], best: b.loss, diag: 'start' as Diagnosis, gradNorm: 0, playing: false };
}

const rng = createRng(11);
export const useLab = create<S>((set, get) => {
  const run = (batches: number) => {
    const s = get(), { net, cfg, train, val } = s;
    let { cursor, epoch, step, best, batchLoss, hist, order } = s;
    for (let k = 0; k < batches; k++) {
      batchLoss = net.trainBatch(order.slice(cursor, cursor + cfg.batch), { lr: cfg.lr, batchSize: cfg.batch, optimizer: cfg.optimizer, weightDecay: cfg.wd });
      step++; cursor += cfg.batch;
      if (cursor < order.length) continue;
      cursor = 0; epoch++; order = shuffle(train.slice(), rng);
      const a = net.evaluate(train), b = net.evaluate(val);
      best = Math.min(best, b.loss);
      hist = [...hist, { epoch, train: a.loss, val: b.loss }];
      // Довга історія: проріджуємо вдвічі, форма кривої зберігається
      if (hist.length > 400) hist = hist.filter((_, i) => i % 2 === 0 || i === hist.length - 1);
    }
    const last = hist[hist.length - 1], diag = diagnose(epoch, last.train, last.val, best);
    set({ cursor, epoch, step, best, batchLoss, hist, order, gradNorm: net.gradNorm(), diag, maps: mapsOf(net, s.maps), version: s.version + 1, playing: s.playing && epoch < 3000 && Number.isFinite(batchLoss) });
  };
  return {
    ...fresh(PRESETS[0].cfg), cfg: PRESETS[0].cfg, preset: 'good', version: 0, show: 'weights',
    configure: (p, preset) => { const cfg = { ...get().cfg, ...p }; set({ cfg, preset: preset ?? null, version: get().version + 1, ...fresh(cfg) }); },
    reset: () => set({ ...fresh(get().cfg), version: get().version + 1 }),
    set: (p) => set(p),
    stepBatch: () => { set({ playing: false }); run(1); },
    advance: run,
  };
});
