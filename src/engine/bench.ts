import { tr } from '../i18n/index.ts';
/** Чесний замір множення матриць у браузері: один потік JavaScript проти GPU через WebGPU. */
export interface Bench { n: number; cpuMs: number; gpuMs: number | null; note: string | null; maxError: number | null }

const SHADER = (n: number) => `
@group(0) @binding(0) var<storage, read> a: array<f32>;
@group(0) @binding(1) var<storage, read> b: array<f32>;
@group(0) @binding(2) var<storage, read_write> c: array<f32>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  var s = 0.0;
  for (var k = 0u; k < ${n}u; k++) { s += a[id.y * ${n}u + k] * b[k * ${n}u + id.x]; }
  c[id.y * ${n}u + id.x] = s;
}`;

/** Мінімальний опис WebGPU, щоб не тягнути окремий пакет типів. */
/* eslint-disable @typescript-eslint/no-explicit-any */
async function onGpu(a: Float32Array<ArrayBuffer>, b: Float32Array<ArrayBuffer>, n: number): Promise<{ ms: number; c: Float32Array }> {
  const gpu = (navigator as any).gpu, adapter = await gpu?.requestAdapter();
  if (!adapter) throw new Error(tr('WebGPU недоступний у цьому браузері'));
  const dev = await adapter.requestDevice(), bytes = n * n * 4, STORAGE = 128, COPY_DST = 8, COPY_SRC = 4, MAP_READ = 1;
  try {
    const buf = (usage: number) => dev.createBuffer({ size: bytes, usage }), A = buf(STORAGE | COPY_DST), B = buf(STORAGE | COPY_DST), C = buf(STORAGE | COPY_SRC), R = buf(COPY_DST | MAP_READ);
    dev.queue.writeBuffer(A, 0, a); dev.queue.writeBuffer(B, 0, b);
    const pipe = await dev.createComputePipelineAsync({ layout: 'auto', compute: { module: dev.createShaderModule({ code: SHADER(n) }), entryPoint: 'main' } });
    const group = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [A, B, C].map((buffer, binding) => ({ binding, resource: { buffer } })) });
    const run = async (times: number) => {
      const t0 = performance.now(), enc = dev.createCommandEncoder();
      for (let i = 0; i < times; i++) { const p = enc.beginComputePass(); p.setPipeline(pipe); p.setBindGroup(0, group); p.dispatchWorkgroups(Math.ceil(n / 8), Math.ceil(n / 8)); p.end(); }
      dev.queue.submit([enc.finish()]);
      await dev.queue.onSubmittedWorkDone();
      return (performance.now() - t0) / times;
    };
    await run(1); // прогрів: компіляція й перше виділення пам’яті
    const ms = await run(12), enc = dev.createCommandEncoder();
    enc.copyBufferToBuffer(C, 0, R, 0, bytes); dev.queue.submit([enc.finish()]);
    await R.mapAsync(1);
    return { ms, c: new Float32Array(R.getMappedRange().slice(0)) };
  } finally { dev.destroy(); }
}

export async function benchmark(n = 512): Promise<Bench> {
  const a = Float32Array.from({ length: n * n }, () => Math.random() - 0.5), b = Float32Array.from({ length: n * n }, () => Math.random() - 0.5), c = new Float32Array(n * n);
  const t0 = performance.now();
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const x = a[i * n + k]; for (let j = 0; j < n; j++) c[i * n + j] += x * b[k * n + j]; }
  const cpuMs = performance.now() - t0;
  try {
    const g = await onGpu(a, b, n);
    let maxError = 0;
    for (let i = 0; i < c.length; i++) maxError = Math.max(maxError, Math.abs(c[i] - g.c[i]));
    return { n, cpuMs, gpuMs: g.ms, note: null, maxError };
  } catch (e) { return { n, cpuMs, gpuMs: null, note: e instanceof Error ? e.message : String(e), maxError: null }; }
}
