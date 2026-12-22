import { tr } from '../i18n/index.ts';
/**
 * Приблизний калькулятор пам’яті. Форми моделей узято з публічних config.json
 * відкритих моделей відповідного розміру; комерційні закриті моделі тут не описано.
 */
export type Precision = 'FP32' | 'FP16' | 'BF16' | 'INT8' | 'INT4';
export const BYTES: Record<Precision, number> = { FP32: 4, FP16: 2, BF16: 2, INT8: 1, INT4: 0.5 };

export interface ModelShape { name: string; ref: string; params: number; layers: number; kvHeads: number; headDim: number }
export const MODELS: ModelShape[] = [
  { name: '1B', ref: 'Llama 3.2 1B', params: 1.23e9, layers: 16, kvHeads: 8, headDim: 64 },
  { name: '3B', ref: 'Llama 3.2 3B', params: 3.21e9, layers: 28, kvHeads: 8, headDim: 128 },
  { name: '7B', ref: 'Mistral 7B', params: 7.25e9, layers: 32, kvHeads: 8, headDim: 128 },
  { name: '14B', ref: 'Qwen2.5 14B', params: 14.7e9, layers: 48, kvHeads: 8, headDim: 128 },
  { name: '32B', ref: 'Qwen2.5 32B', params: 32.5e9, layers: 64, kvHeads: 8, headDim: 128 },
  { name: '70B', ref: 'Llama 3.1 70B', params: 70.6e9, layers: 80, kvHeads: 8, headDim: 128 },
  { name: '405B', ref: 'Llama 3.1 405B', params: 405e9, layers: 126, kvHeads: 8, headDim: 128 },
];

export interface MemoryInput { model: ModelShape; precision: Precision; context: number; batch: number; kvPrecision: Precision; mode: 'inference' | 'training' }
export interface MemoryResult { weights: number; kv: number; optimizer: number; overhead: number; total: number }

/** Байти. Overhead: 10 % ваг + 0.5 ГБ на runtime — грубе припущення. */
export function estimateMemory({ model, precision, context, batch, kvPrecision, mode }: MemoryInput): MemoryResult {
  if (mode === 'training') {
    // Повний fine-tuning зі змішаною точністю: ваги+градієнти BF16, master-ваги й два моменти AdamW у FP32
    const weights = model.params * 2;
    const optimizer = model.params * (2 + 4 + 4 + 4);
    const overhead = (weights + optimizer) * 0.1;
    return { weights, kv: 0, optimizer, overhead, total: weights + optimizer + overhead };
  }
  const weights = model.params * BYTES[precision];
  const kv = 2 * model.layers * model.kvHeads * model.headDim * context * batch * BYTES[kvPrecision];
  const overhead = weights * 0.1 + 0.5 * 2 ** 30;
  return { weights, kv, optimizer: 0, overhead, total: weights + kv + overhead };
}

export const GIB = 2 ** 30;
export const formatBytes = (b: number) =>
  b >= 1024 * GIB ? tr`${(b / GIB / 1024).toFixed(2)} ТБ` : b >= 100 * GIB ? tr`${(b / GIB).toFixed(0)} ГБ` : tr`${(b / GIB).toFixed(1)} ГБ`;

/** Побітове подання числа у форматі. */
export function floatBits(x: number, fmt: 'FP32' | 'FP16' | 'BF16'): { sign: string; exp: string; frac: string; value: number } {
  const buf = new DataView(new ArrayBuffer(4));
  buf.setFloat32(0, x);
  let bits = buf.getUint32(0);
  if (fmt === 'FP32') {
    const s = bits.toString(2).padStart(32, '0');
    return { sign: s[0], exp: s.slice(1, 9), frac: s.slice(9), value: buf.getFloat32(0) };
  }
  if (fmt === 'BF16') {
    // Округлення до найближчого парного на 16 молодших бітах
    const low = bits & 0xffff;
    bits = (bits >>> 16) + (low > 0x8000 || (low === 0x8000 && (bits >>> 16) & 1) ? 1 : 0);
    buf.setUint32(0, (bits << 16) >>> 0);
    const s = bits.toString(2).padStart(16, '0');
    return { sign: s[0], exp: s.slice(1, 9), frac: s.slice(9), value: buf.getFloat32(0) };
  }
  const h = toHalf(x);
  const s = h.toString(2).padStart(16, '0');
  return { sign: s[0], exp: s.slice(1, 6), frac: s.slice(6), value: fromHalf(h) };
}

function toHalf(x: number): number {
  const sign = x < 0 || Object.is(x, -0) ? 0x8000 : 0;
  const a = Math.abs(x);
  if (Number.isNaN(x)) return 0x7e00;
  if (a >= 65520) return sign | 0x7c00;
  if (a < 2 ** -14) return sign | roundEven(a / 2 ** -24);
  let e = Math.floor(Math.log2(a));
  if (2 ** e > a) e--;
  let m = roundEven((a / 2 ** e - 1) * 1024);
  if (m === 1024) { m = 0; e++; }
  return sign | ((e + 15) << 10) | m;
}
function fromHalf(h: number): number {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023;
  if (e === 31) return m ? NaN : s * Infinity;
  return e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * m * 2 ** -24;
}
function roundEven(x: number): number {
  const f = Math.floor(x), d = x - f;
  return d > 0.5 || (d === 0.5 && f % 2 === 1) ? f + 1 : f;
}

/** Симетрична квантизація масиву на `bits` біт, group = розмір групи зі спільним масштабом. */
export function quantize(x: Float32Array, bits: number, group = 32): { out: Float32Array; rmse: number } {
  const q = 2 ** (bits - 1) - 1, out = new Float32Array(x.length);
  let err = 0;
  for (let g = 0; g < x.length; g += group) {
    const end = Math.min(x.length, g + group);
    let mx = 0;
    for (let i = g; i < end; i++) mx = Math.max(mx, Math.abs(x[i]));
    const s = mx / q || 1;
    for (let i = g; i < end; i++) { out[i] = Math.round(x[i] / s) * s; err += (out[i] - x[i]) ** 2; }
  }
  return { out, rmse: Math.sqrt(err / x.length) };
}

/** Ціле число після симетричної квантизації до діапазону [-range, range]: код, біти доповнення до двох і відновлене значення. */
export function intBits(x: number, bits: 8 | 4, range = 1): { code: number; bits: string; value: number } {
  const q = 2 ** (bits - 1) - 1, scale = range / q, code = Math.max(-q, Math.min(q, Math.round(x / scale)));
  return { code, bits: (code & (2 ** bits - 1)).toString(2).padStart(bits, '0'), value: code * scale };
}

/** Типові пристрої. usable — частка пам’яті, яку реально віддати моделі; bandwidth — ГБ/с за специфікацією. */
export interface Device { name: string; memory: number; usable: number; bandwidth: number }
export const DEVICES: Device[] = [
  { name: tr('Mac mini M4, 16 ГБ'), memory: 16, usable: 0.7, bandwidth: 120 },
  { name: tr('RTX 4090, 24 ГБ'), memory: 24, usable: 0.95, bandwidth: 1008 },
  { name: tr('H100, 80 ГБ'), memory: 80, usable: 0.95, bandwidth: 3350 },
  { name: tr('8 × H100, 640 ГБ'), memory: 640, usable: 0.95, bandwidth: 26800 },
];
/** Верхня межа decode для одного запиту: щотокена з пам’яті читають усі ваги та KV cache. */
export const maxTokensPerSecond = (d: Device, r: MemoryResult) => (d.bandwidth * 1e9) / (r.weights + r.kv);
