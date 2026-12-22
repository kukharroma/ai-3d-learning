/** Рівні з власною математикою: attention, QKV, matmul, нейромережа, нейрон, diffusion. */
import { tr } from '../../i18n/index.ts';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import { createRng, gaussian } from '../../engine/rng';
import { showToken } from '../../engine/tokenizer';
import { useModels } from '../../store/models';
import { useRun } from '../../store/run';
import type { V3 } from '../../three/camera';
import { anim, smooth } from '../../three/clock';
import { arc, Frame3D, Heat, Label, Link, Wire } from '../../three/kit';
import { C } from '../../three/palette';
import type { Level } from './levels';

/** Лічильник, що йде з анімаційним часом: 0..n-1 */
function useTick(n: number, period: number): number {
  const [i, setI] = useState(0);
  const t = useRef(0);
  useFrame(() => { t.current += anim.dt; if (t.current > period) { t.current = 0; setI((x) => (x + 1) % n); } });
  return Math.min(i, n - 1);
}

function AttentionLevel() {
  const run = useRun((s) => s.run), tok = useModels((s) => s.models?.tok), gpt = useModels((s) => s.models?.gpt);
  const data = useMemo(() => {
    if (!run || !gpt) return null;
    const { layers, T, total } = run.steps[0].trace, from = Math.max(0, T - 8), n = T - from, m = new Float32Array(n * n);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) m[r * n + c] = layers[1].attn[(r + from) * total + c + from];
    return { m, n, ids: run.promptIds.slice(from) };
  }, [run, gpt]);
  const row = useTick(data?.n ?? 1, 1.6);
  const mask = useMemo(() => (r: number) => r === row, [row]);
  if (!data || !tok) return null;
  const { m, n, ids } = data, pitch = 0.98;
  return (
    <group position={[-0.6, 0.4, 0]}>
      <Heat data={m} rows={n} cols={n} cell={0.86} gap={0.12} depth={1.4} scale="attn" max={1} mask={mask} />
      <Frame3D size={[n * pitch + 0.4, n * pitch + 0.4, 0.1]} color={C.attn} opacity={0.25} />
      {ids.map((id, i) => (
        <group key={i}>
          <Label mono position={[-(n * pitch) / 2 - 0.4, ((n - 1) / 2 - i) * pitch, 0]} anchor="right" size={0.36} color={i === row ? C.ink : C.dim} billboard={false}>{showToken(tok.token(id))}</Label>
          <Label mono position={[(i - (n - 1) / 2) * pitch, (n * pitch) / 2 + 0.35, 0]} anchor="left" size={0.32} color={C.dim} billboard={false} rotation={[0, 0, 0.7]}>{showToken(tok.token(id))}</Label>
        </group>
      ))}
      <Label position={[0, -(n * pitch) / 2 - 0.8, 0]} size={0.42} color={C.soft}>{tr('softmax(Q·K^T / √24), шар 2, голова 1')}</Label>
      <Link points={arc([-6.4, 0, 0], [-4.8, 0, 0])} color={C.data} />
      <Link points={arc([4.8, 0, 0], [5.6, 0, 0])} color={C.attn} count={3} />
    </group>
  );
}

const VIEW = 12;
/** Верхній лівий кут матриці ваг, перші VIEW вимірів. */
function useQkvData() {
  const run = useRun((s) => s.run), gpt = useModels((s) => s.models?.gpt);
  return useMemo(() => {
    if (!run || !gpt) return null;
    const t = run.steps[0].trace, d = gpt.cfg.dim, last = t.T - 1, L = t.layers[0];
    const slice = (a: Float32Array) => a.slice(last * d, last * d + VIEW);
    const w = (name: string) => { const W = gpt.weight(`l0.${name}`), out = new Float32Array(VIEW * VIEW); for (let r = 0; r < VIEW; r++) for (let c = 0; c < VIEW; c++) out[r * VIEW + c] = W[r * d + c]; return out; };
    return { x: slice(L.norm1), W: [w('wq'), w('wk'), w('wv')], out: [slice(L.q), slice(L.k), slice(L.v)] };
  }, [run, gpt]);
}

function QkvLevel() {
  const data = useQkvData();
  if (!data) return null;
  const rows = [['Query', tr('Що я шукаю?'), C.data], ['Key', tr('Що я маю?'), C.attn], ['Value', tr('Що я передам?'), C.learn]] as const;
  return (
    <>
      <Heat data={data.x} rows={VIEW} cols={1} cell={0.5} cellW={0.9} position={[-10.4, 0, 0]} depth={1} />
      <Label position={[-10.4, 4.1, 0]} size={0.5}>{tr('x: вектор токена')}</Label>
      <Label position={[-10.4, -4, 0]} size={0.36} color={C.dim}>{tr`перші ${VIEW} із 96 вимірів`}</Label>
      {rows.map(([name, hint, color], i) => {
        const y = (1 - i) * 5;
        return (
          <group key={name}>
            <Link points={arc([-9.6, y * 0.12, 0], [-1.6, y, 0], [0, y * 0.18, 0])} color={color} count={4} />
            <Heat data={data.W[i]} rows={VIEW} cols={VIEW} cell={0.27} gap={0.04} depth={0.6} position={[0.6, y, 0]} />
            <Label position={[0.6, y + 2.25, 0]} size={0.4} color={color}>{`W_${name[0]}  (96 × 96)`}</Label>
            <Link points={arc([2.7, y, 0], [5.4, y, 0])} color={color} count={3} />
            <Heat data={data.out[i]} rows={1} cols={VIEW} cell={0.62} cellW={0.32} gap={0.05} depth={0.9} position={[7.8, y, 0]} />
            <Label position={[7.8, y + 1, 0]} size={0.55} color={color}>{name}</Label>
            <Label position={[7.8, y - 0.95, 0]} size={0.4} color={C.soft}>{hint}</Label>
          </group>
        );
      })}
    </>
  );
}

const N = 4;
function MatmulLevel() {
  const data = useQkvData();
  const cell = useTick(N * N, 1.3);
  const calc = useMemo(() => {
    if (!data) return null;
    // A: 4 рядки по 4 значення нормалізованого входу; B: кут 4×4 матриці W_Q
    const A = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => data.x[(r * 3 + c) % VIEW]));
    const B = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => data.W[0][r * VIEW + c]));
    const Cm = A.map((row) => B[0].map((_, c) => row.reduce((s, a, k) => s + a * B[k][c], 0)));
    return { A, B, Cm };
  }, [data]);
  if (!calc) return null;
  const r = Math.floor(cell / N), c = cell % N, f = (x: number) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(2);
  const grid = (m: number[][], x: number, name: string, lit: (i: number, j: number) => boolean, color: string, hide?: (i: number, j: number) => boolean) => (
    <group position={[x, 1.6, 0]}>
      <Label position={[0, 3.6, 0]} size={0.6} color={color}>{name}</Label>
      <Heat data={m.flat()} rows={N} cols={N} cell={1.25} gap={0.12} depth={0.12} mask={lit} max={Math.max(...m.flat().map(Math.abs))} />
      {m.flatMap((row, i) => row.map((v, j) => <Label key={`${i}${j}`} mono position={[(j - 1.5) * 1.37, (1.5 - i) * 1.37, 0.5]} size={0.36} color={lit(i, j) ? C.ink : C.dim} billboard={false}>{hide?.(i, j) ? '…' : f(v)}</Label>))}
    </group>
  );
  return (
    <>
      {grid(calc.A, -7.8, tr('A (вхід)'), (i) => i === r, C.data)}
      <Label position={[-3.9, 1.6, 0]} size={1}>×</Label>
      {grid(calc.B, 0, tr('B (кут W_Q)'), (_, j) => j === c, C.attn)}
      <Label position={[3.9, 1.6, 0]} size={1}>=</Label>
      {grid(calc.Cm, 7.8, 'A · B', (i, j) => i * N + j <= cell, C.learn, (i, j) => i * N + j > cell)}
      <Label mono position={[0, -3.4, 0]} size={0.46} color={C.soft}>{calc.A[r].map((a, k) => `${f(a)}·${f(calc.B[k][c])}`).join('  +  ')}</Label>
      <Label mono position={[0, -4.4, 0]} size={0.62} color={C.learn}>{`= ${calc.Cm[r][c].toFixed(4)}`}</Label>
    </>
  );
}

function NetLevel() {
  const { layers, lines } = useMemo(() => {
    const rng = createRng(4), sizes = [5, 8, 8, 3];
    const layers = sizes.map((n, l) => Array.from({ length: n }, (_, i): V3 => [(l - 1.5) * 5.6, (i - (n - 1) / 2) * 1.12 - 1.4, Math.sin(i * 1.3 + l) * 0.5]));
    const lines: { a: V3; b: V3; w: number }[] = [];
    for (let l = 0; l < 3; l++) for (const a of layers[l]) for (const b of layers[l + 1]) lines.push({ a, b, w: gaussian(rng) });
    return { layers, lines };
  }, []);
  const pass = useTick(4, 0.8);
  return (
    <>
      {(['pos', 'neg'] as const).map((s) => [0, 1].map((strong) => {
        const pts = lines.filter((x) => x.w > 0 === (s === 'pos') && Number(Math.abs(x.w) > 0.8) === strong).flatMap((x) => [x.a, x.b]);
        return <Wire key={s + strong} points={pts} segments color={s === 'pos' ? C.data : C.err} opacity={strong ? 0.5 : 0.13} width={strong ? 1.4 : 1} />;
      }))}
      {layers.map((l, i) => l.map((p, j) => (
        <mesh key={`${i}-${j}`} position={p} raycast={() => null}><sphereGeometry args={[0.32, 20, 20]} /><meshStandardMaterial color={C.slab} emissive={i === 0 ? C.data : i === 3 ? C.learn : C.attn} emissiveIntensity={pass === i ? 2.2 : 0.6} /></mesh>
      )))}
      {[tr('Вхідний шар'), tr('Прихований'), tr('Прихований'), tr('Вихідний шар')].map((t, i) => <Label key={i} position={[(i - 1.5) * 5.6, -7, 0]} size={0.44} color={C.soft}>{t}</Label>)}
    </>
  );
}

function NeuronLevel() {
  const [t, setT] = useState(0);
  const acc = useRef(0);
  useFrame(() => { acc.current += anim.dt; if (acc.current > 0.12) { acc.current = 0; setT(anim.t); } });
  const w = [0.8, -1.2, 0.5], b = 0.1, x = [Math.sin(t * 0.7), Math.sin(t * 0.43 + 1), Math.cos(t * 0.9)];
  const z = x.reduce((s, v, i) => s + v * w[i], b), f = (v: number) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2);
  return (
    <>
      {x.map((v, i) => {
        const y = (1 - i) * 3.6;
        return (
          <group key={i}>
            <Label mono position={[-9.6, y, 0]} size={0.62} color={C.data} anchor="right">{`x${i + 1} = ${f(v)}`}</Label>
            <Link points={arc([-9.2, y, 0], [-1.2, y * 0.2, 0])} color={w[i] > 0 ? C.data : C.err} width={1 + Math.abs(w[i]) * 2} count={4} />
            <Label mono position={[-5, y * 0.66 + 0.6, 0]} size={0.46} color={C.soft}>{`w = ${f(w[i])}`}</Label>
          </group>
        );
      })}
      <Label mono position={[0.6, 2.6, 0]} size={0.5} color={C.soft}>{`b = ${f(b)}`}</Label>
      <Label mono position={[3.9, 1.5, 0]} size={0.52} color={C.attn}>{`z = ${f(z)}`}</Label>
      <Link points={arc([8.7, 0, 0], [11, 0, 0])} color={C.learn} count={3} />
      <Label mono position={[11.2, 0, 0]} size={0.66} color={C.learn} anchor="left">{`y = ${f(Math.tanh(z))}`}</Label>
    </>
  );
}

const PX = 14;
function DiffusionLevel() {
  const { clean, noise } = useMemo(() => {
    const rng = createRng(12), clean = new Float32Array(PX * PX), noise = Float32Array.from({ length: PX * PX }, () => gaussian(rng));
    for (let r = 0; r < PX; r++) for (let c = 0; c < PX; c++) {
      const x = (c - 6.5) / 6.5, y = (r - 6.5) / 6.5, d = Math.hypot(x, y);
      const eye = Math.hypot(Math.abs(x) - 0.34, y + 0.25) < 0.14, mouth = y > 0.12 && Math.abs(Math.hypot(x, y - 0.02) - 0.5) < 0.1;
      clean[r * PX + c] = d < 0.95 ? (eye || mouth ? -1 : 1) : -0.2;
    }
    return { clean, noise };
  }, []);
  const steps = [0.02, 0.25, 0.55, 0.82, 1];
  const at = useTick(steps.length + 1, 1.1);
  return (
    <>
      {steps.map((abar, i) => {
        const x = (i - 2) * 5.4;
        const img = Float32Array.from(clean, (v, k) => Math.sqrt(abar) * v + Math.sqrt(1 - abar) * noise[k]);
        return (
          <group key={i} position={[x, 2.2, 0]}>
            <Heat data={img} rows={PX} cols={PX} cell={0.26} gap={0.03} depth={0.22} scale="learn" max={1.4} opacity={i <= at ? 1 : 0.25} />
            <Label position={[0, -2.7, 0]} size={0.42} color={i === at ? C.ink : C.dim}>{i === 0 ? tr('чистий шум') : i === 4 ? tr('зображення') : tr`крок ${i}`}</Label>
            {i < 4 && <Link points={[[2.15, 0, 0], [3.25, 0, 0]]} color={C.learn} count={2} size={0.24} />}
            {i < 4 && <Wire points={arc([0, -3.1, 0], [-x * 0.98, -6.8, 0])} color={C.attn} opacity={0.15 + 0.4 * smooth(1, 0, Math.abs(at - i))} />}
          </group>
        );
      })}
    </>
  );
}

export function CustomLevel({ kind }: { kind: NonNullable<Level['custom']> }) {
  switch (kind) {
    case 'attention': return <AttentionLevel />;
    case 'qkv': return <QkvLevel />;
    case 'matmul': return <MatmulLevel />;
    case 'nn': return <NetLevel />;
    case 'neuron': return <NeuronLevel />;
    case 'diffusion': return <DiffusionLevel />;
  }
}
