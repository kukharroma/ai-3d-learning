/** Конвеєр навчання: 19 станцій на чотирьох полицях. Ілюстрації анімовані, числа там, де вони є, справжні. */
import { tr } from '../../i18n/index.ts';
import { useMemo } from 'react';
import { Color } from 'three';
import { quantize } from '../../engine/memory';
import { createRng, gaussian } from '../../engine/rng';
import { showToken } from '../../engine/tokenizer';
import { TERM_BY_ID } from '../../content/registry';
import { useApp } from '../../store/app';
import { type Models, useModels } from '../../store/models';
import type { V3 } from '../../three/camera';
import { arc, Flow, Heat, HBars, Label, Link, Orb, Slab, Spin, Station, Swarm, Wire, type Particle } from '../../three/kit';
import { C } from '../../three/palette';
import { TRAIN_ORDER, TRAIN_PHASES, TRAIN_POS } from './layout';

const DATA = new Color(C.data), WARN = new Color(C.warn), ERR = new Color(C.err), LEARN = new Color(C.learn), ATTN = new Color(C.attn), DIM = new Color('#39415f');
const fr = (x: number) => x - Math.floor(x), ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const rand = (() => { const r = createRng(5); return Array.from({ length: 400 }, () => r()); })();
const R = (i: number, k = 0) => rand[(i * 7 + k * 53) % 400];

/** Мініатюрна мережа 3–4–2 із потоком уперед або назад. */
function MiniNet({ dir, color }: { dir: 1 | -1 | 0; color: string }) {
  const { nodes, lines, paths } = useMemo(() => {
    const cols = [3, 4, 2].map((n, c) => Array.from({ length: n }, (_, i): V3 => [(c - 1) * 2.4, (i - (n - 1) / 2) * 1.15, 0]));
    const lines: V3[] = [], paths: V3[][] = [];
    for (let c = 0; c < 2; c++) for (const a of cols[c]) for (const b of cols[c + 1]) lines.push(a, b);
    for (const [a, b, c] of [[0, 1, 0], [1, 3, 1], [2, 0, 0], [2, 2, 1]]) { const p = [cols[0][a], cols[1][b], cols[2][c]]; paths.push(dir < 0 ? p.reverse() : p); }
    return { nodes: cols.flat(), lines, paths };
  }, [dir]);
  const c = useMemo(() => new Color(color), [color]);
  return (
    <>
      <Wire points={lines} segments color={color} opacity={0.28} />
      <Swarm n={nodes.length} sphere step={(i, t, o) => { const wave = dir ? Math.max(0, Math.sin(t * 2.4 - dir * nodes[i][0] * 0.9)) : 0; o.p = nodes[i]; const s = 0.42 + wave * 0.16; o.s = [s, s, s]; o.c.copy(c).multiplyScalar(0.55 + wave * 0.7); }} />
      {dir !== 0 && paths.map((p, i) => <Flow key={i} points={p} color={color} count={2} speed={0.4} size={0.36} />)}
    </>
  );
}

/** Документи: картки пливуть, фільтруються, зливаються або пакуються залежно від етапу. */
const CARD: V3 = [0.62, 0.8, 0.07];
const kindColor = (i: number, c: Color) => c.copy(i % 5 === 0 ? ERR : i % 5 === 1 ? WARN : i % 5 === 2 ? ATTN : DATA);
const collect = (i: number, t: number, o: Particle) => {
  const u = fr(t * 0.09 + R(i)), a = R(i, 1) * 6.28, r = mix(3.1, 0.4 + R(i, 3) * 1.1, ease(u * 1.3));
  o.p = [Math.cos(a) * r, Math.sin(a) * r * 0.8, (R(i, 2) - 0.5) * 2]; o.r = (1 - u) * (R(i, 4) - 0.5) * 2; const s = Math.min(1, u * 8) * Math.min(1, (1 - u) * 8);
  o.s = [CARD[0] * s, CARD[1] * s, CARD[2]]; kindColor(i, o.c);
};
const clean = (i: number, t: number, o: Particle) => {
  const u = fr(t * 0.1 + i / 22), bad = i % 5 < 2, k = ease((u - 0.5) * 4), y = (R(i, 1) - 0.5) * 3.4;
  o.p = bad ? [mix(-3.4, 3.4, Math.min(u, 0.52)), y - k * 4 * Math.max(0, u - 0.5) * 2, 0] : [mix(-3.4, 3.4, u), y * mix(1, 0.7, k), 0];
  o.r = bad ? k * 1.4 : 0; const s = Math.min(1, u * 9) * (bad ? 1 - ease((u - 0.72) * 5) : Math.min(1, (1 - u) * 9));
  o.s = [CARD[0] * s, CARD[1] * s, CARD[2]]; kindColor(i, o.c); if (bad && u > 0.5) o.c.copy(ERR);
};
const dedup = (i: number, t: number, o: Particle) => {
  const g = i % 8, copy = Math.floor(i / 8), u = ease(fr(t * 0.16) * 1.7 - 0.3), x = ((g % 4) - 1.5) * 1.6, y = (g < 4 ? 1 : -1) * 1.15;
  o.p = [x + copy * 0.34 * (1 - u), y + copy * 0.28 * (1 - u), -copy * 0.3]; const s = copy ? 1 - u : 1;
  o.s = [CARD[0] * 1.15 * s, CARD[1] * 1.15 * s, CARD[2]]; o.c.copy(copy ? WARN : DATA).multiplyScalar(copy ? 0.7 : 1);
};
const prep = (i: number, t: number, o: Particle) => {
  const c = i % 8, r = Math.floor(i / 8), val = r === 5, seg = R(i, Math.floor(t * 0.4 + R(r) * 2));
  o.p = [(c - 3.5) * 0.76, (2.5 - r) * 0.72 - (val ? 0.3 : 0), 0]; o.s = [0.7, 0.5, 0.14]; o.c.copy(val ? WARN : DATA).multiplyScalar(0.45 + seg * 0.65);
};
const G = Array.from({ length: 150 }, ((r) => () => [gaussian(r), gaussian(r), gaussian(r)])(createRng(9)));
const init = (i: number, t: number, o: Particle) => { const [x, y, z] = G[i], k = 0.95 + Math.sin(t * 0.8 + i) * 0.03; o.p = [x * 1.1 * k, y * 0.85 * k, z * 0.7]; o.s = [0.13, 0.13, 0.13]; o.c.copy(x < 0 ? ERR : DATA); };
const val = (x: number) => 0.32 * x * x - 1.7;
const valley: V3[] = Array.from({ length: 41 }, (_, i) => { const x = (i / 40) * 6 - 3; return [x, val(x), 0]; });
const roll = (i: number, t: number, o: Particle) => { const s = Math.floor(fr(t * 0.11) * 14), k = i, x = -2.8 * 0.72 ** k; o.p = [x, val(x) + 0.22, 0]; const z = k > s ? 0 : k === s ? 0.5 : 0.2; o.s = [z, z, z]; o.c.copy(k === s ? LEARN : DIM); };
const zig: V3[] = Array.from({ length: 15 }, (_, i) => [-2.9 + i * 0.36, (i % 2 ? -1 : 1) * 1.5 * 0.9 ** i, 0]);
const smooth: V3[] = Array.from({ length: 15 }, (_, i) => [-2.9 + i * 0.4, 1.5 * Math.exp(-i * 0.42), 0.1]);
const ring = (rx: number, ry: number): V3[] => Array.from({ length: 41 }, (_, i) => [2.2 + Math.cos((i / 40) * 6.2832) * rx, Math.sin((i / 40) * 6.2832) * ry, -0.1]);
const chat = (i: number, t: number, o: Particle) => {
  const row = Math.floor(i / 9), ai = row % 2 === 1, c = i % 9, wave = fr(t * 0.35) * 11;
  o.p = [(c - 4) * 0.62 + (ai ? 0.25 : -0.25), (1.5 - row) * 0.95, 0]; o.s = [0.54, 0.5, 0.12];
  o.c.copy(ai ? LEARN : DIM).multiplyScalar(ai ? 0.5 + Math.max(0, 1 - Math.abs(wave - c)) * 0.8 : 1);
};
const serve = (i: number, t: number, o: Particle) => {
  const u = fr(t * 0.22 + i / 14), srv = i % 3, y = (srv - 1) * 1.7;
  o.p = u < 0.5 ? [mix(-3.4, 0.9, u * 2), mix((R(i) - 0.5) * 3, y, ease(u * 2)), 0.6] : [mix(0.9, 3.4, u * 2 - 1), y, 0.6]; o.s = [0.17, 0.17, 0.17]; o.c.copy(u < 0.5 ? DATA : LEARN);
};

function Art({ id, m }: { id: string; m: Models }) {
  const small = useMemo(() => m.gpt.weight('l0.wq').slice(0, 96 * 8), [m]);
  const [fp, q4] = useMemo(() => { const g = new Float32Array(64), q = quantize(small, 3, 96).out, h = new Float32Array(64); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { g[r * 8 + c] = small[r * 96 + c]; h[r * 8 + c] = q[r * 96 + c]; } return [g, h]; }, [small]);
  const curve = useMemo(() => { const L = m.log.log, y = (v: number) => (Math.log10(v) + 0.45) * 1.9; return (['train', 'val'] as const).map((k) => L.map((p): V3 => [(p.step / m.log.steps - 0.5) * 6.2, y(p[k]), 0])); }, [m]);
  const last = m.log.log[m.log.log.length - 1];
  switch (id) {
    case 'data-collection': return <Swarm n={34} step={collect} />;
    case 'data-cleaning': return <><Slab size={[0.18, 4.6, 1.4]} color={C.learn} active /><Swarm n={22} step={clean} /></>;
    case 'deduplication': return <Swarm n={24} step={dedup} />;
    case 'dataset-prep': return <><Swarm n={48} step={prep} /><Label position={[3.5, 0.4, 0]} size={0.36} color={C.data}>train</Label><Label position={[3.4, -2.1, 0]} size={0.36} color={C.warn}>val</Label></>;
    case 'tokenizer-training': return <>{m.tok.merges.slice(0, 6).map(([a, b], i) => <Label key={i} mono position={[0, 1.9 - i * 0.76, 0]} size={0.46} color={i < 2 ? C.ink : C.soft}>{`${showToken(a)} + ${showToken(b)} → ${showToken(a + b)}`}</Label>)}</>;
    case 'param-init': return <Swarm n={150} step={init} />;
    case 'pre-training': return <><Wire points={curve[1]} color={C.warn} width={2} opacity={0.9} /><Wire points={curve[0]} color={C.learn} width={2.6} opacity={1} /><Flow points={curve[0]} color={C.learn} count={3} speed={0.14} size={0.55} /><Label position={[1.6, 1.5, 0]} size={0.4} color={C.soft}>{`loss ${m.log.log[0].train.toFixed(2)} → ${last.train.toFixed(2)}`}</Label></>;
    case 'forward': return <MiniNet dir={1} color={C.data} />;
    case 'loss': return <><HBars position={[-1.1, 0.7, 0]} w={2.8} h={0.9} bars={[{ label: tr('ціль'), value: 1, text: '1.00', color: C.learn }, { label: tr('модель'), value: 0.35, text: '0.35', color: C.data }]} /><Label mono position={[0, -1.4, 0]} size={0.62} color={C.err}>−ln 0.35 = 1.05</Label></>;
    case 'backprop': return <MiniNet dir={-1} color="#ff6bd0" />;
    case 'gradient-descent': return <><Wire points={valley} color={C.attn} width={2.4} opacity={0.9} /><Swarm n={14} sphere step={roll} /></>;
    case 'adamw': return <>{[0.5, 1.1, 1.7].map((k) => <Wire key={k} points={ring(k * 1.7, k * 0.8)} color={C.dim} opacity={0.4} width={1} />)}<Wire points={zig} color={C.warn} width={1.8} opacity={0.8} /><Wire points={smooth} color={C.learn} width={2.6} opacity={1} /><Flow points={smooth} color={C.learn} count={2} size={0.5} /><Label position={[-1.5, -2.2, 0]} size={0.36} color={C.warn}>SGD</Label><Label position={[1.2, -2.2, 0]} size={0.36} color={C.learn}>AdamW</Label></>;
    case 'sft': return <><Swarm n={36} step={chat} /><Label position={[0, -2.6, 0]} size={0.36} color={C.dim}>{tr('зелені токени дають loss, сірі — ні')}</Label></>;
    case 'rlhf': return <><Spin axis="z" speed={-0.4}><Wire points={Array.from({ length: 33 }, (_, i): V3 => [Math.cos((i / 36) * 6.2832) * 2.1, Math.sin((i / 36) * 6.2832) * 2.1, 0])} color={C.warn} opacity={0.6} width={2} /></Spin><Label position={[-1.9, 1.5, 0.2]} size={0.44} color={C.data}>policy</Label><Label position={[1.9, 1.5, 0.2]} size={0.44}>{tr('відповідь')}</Label><Label position={[0, -2.2, 0.2]} size={0.44} color={C.warn}>reward model</Label><Orb r={0.8} color={C.warn} base={0.15} /><Label position={[0, 0, 0.5]} size={0.6}>+0.8</Label></>;
    case 'dpo': return <>{[1, -1].map((s) => <group key={s} position={[0, s * 1.15, 0]}><Slab size={[5.6, 1.5, 0.3]} color={s > 0 ? C.learn : C.err} /><Label position={[0, 0, 0.3]} size={0.42} billboard={false}>{s > 0 ? tr('краща відповідь ↑') : tr('гірша відповідь ↓')}</Label></group>)}</>;
    case 'evaluation': return <HBars position={[-1, 0, 0]} w={2.8} h={1.1} bars={[{ label: 'train', value: Math.min(1, last.train / 0.12), text: last.train.toFixed(3), color: C.learn }, { label: 'val', value: Math.min(1, last.val / 0.12), text: last.val.toFixed(3), color: C.warn }]} />;
    case 'quantization': return <>{[fp, q4].map((d, i) => <Heat key={i} data={d} rows={8} cols={8} cell={0.32} gap={0.05} depth={0.4} position={[i ? 1.75 : -1.75, 0.2, 0]} />)}<Label position={[-1.75, -1.8, 0]} size={0.38} color={C.soft}>FP32</Label><Label position={[1.75, -1.8, 0]} size={0.38} color={C.learn}>INT3</Label></>;
    case 'deployment': return <>{[-1, 0, 1].map((i) => <group key={i} position={[0.9, i * 1.7, 0]}><Slab size={[1.7, 1.2, 1]} color={C.learn} /><Label position={[0, 0, 0.6]} size={0.34} billboard={false}>{tr('репліка')}</Label></group>)}<Swarm n={14} sphere step={serve} /></>;
    case 'inference': return <><MiniNet dir={1} color={C.learn} /><Label position={[0, -2.5, 0]} size={0.38} color={C.dim}>{tr('ваги не змінюються')}</Label></>;
    default: return null;
  }
}

export function PipelineWorld() {
  const m = useModels((s) => s.models), step = useApp((s) => s.explore.steps.training ?? 0), selected = useApp((s) => s.explore.selected);
  if (!m) return null;
  const active = selected && TRAIN_ORDER.includes(selected) ? selected : TRAIN_ORDER[step];
  return (
    <>
      {TRAIN_PHASES.map((p, pi) => {
        const first = TRAIN_POS[p.ids[0]], last = TRAIN_POS[p.ids[p.ids.length - 1]], next = TRAIN_PHASES[pi + 1];
        return (
          <group key={p.title}>
            <Label position={[first[0] - 5, p.y + 0.4, 0]} anchor="right" size={1.05} color={p.color}>{p.title}</Label>
            {p.ids.slice(1).map((id, i) => { const a = TRAIN_POS[p.ids[i]], b = TRAIN_POS[id]; return <Link key={id} points={[[a[0] + 3.7, a[1], 0], [b[0] - 3.7, b[1], 0]]} color={p.color} count={2} speed={0.5} />; })}
            {next && <Link points={[[last[0] + 3.7, p.y, 0], [last[0] + 5.4, p.y - 2, -1.5], [last[0] + 3, p.y - 6.4, -3], [TRAIN_POS[next.ids[0]][0] - 3, p.y - 6.4, -3], [TRAIN_POS[next.ids[0]][0] - 4.9, p.y - 9, -1.5], [TRAIN_POS[next.ids[0]][0] - 3.7, next.y, 0]]} color={next.color} count={9} speed={0.13} opacity={0.25} />}
          </group>
        );
      })}
      {/* Цикл навчання: AdamW → знову прямий прохід */}
      <Link points={arc([TRAIN_POS.adamw[0], 2.6, 0], [TRAIN_POS.forward[0], 2.6, 0], [0, -1.3, 0])} color={C.attn} count={8} speed={0.16} />
      <Label position={[TRAIN_POS['gradient-descent'][0] - 4.5, 0.75, 0]} size={0.46} color={C.attn}>{tr`цикл повторюється: у міні-GPT — ${m.log.steps} кроків`}</Label>
      {TRAIN_ORDER.map((id) => <Station key={id} at={TRAIN_POS[id]} size={[7.2, 5.9]} title={TERM_BY_ID[id].title} sub={TERM_BY_ID[id].sub} term={id} color={TRAIN_PHASES.find((p) => (p.ids as readonly string[]).includes(id))!.color} active={active === id}><Art id={id} m={m} /></Station>)}
    </>
  );
}
