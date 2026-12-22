import { tr } from '../../i18n/index.ts';
import { useMemo } from 'react';
import { ropeAngle } from '../../engine/gpt';
import { showToken } from '../../engine/tokenizer';
import { lensOf, STAGES } from '../../journey/stages';
import { useJourney } from '../../journey/store';
import { useApp } from '../../store/app';
import { type Models, useModels } from '../../store/models';
import { type Run, useRun } from '../../store/run';
import type { V3 } from '../../three/camera';
import { arc, Fade, Frame3D, Heat, HBars, Label, Link, Orb, Slab, Spin, Station, Wire } from '../../three/kit';
import { C } from '../../three/palette';
import { pct } from '../../ui/viz';
import { STEPS } from '../steps';
import { DIMS, MAX_ROWS, PITCH, ROW, X } from './layout';

/** Порядок станцій: у Journey ще не пройдені лишаються притлумленими. */
const ORDER = ['prompt', 'tokenization', 'token-ids', 'embeddings', 'positional', 'norm', 'qkv', 'attention-matrix', 'multi-head', 'residual', 'ffn', 'transformer-layer', 'hidden-states', 'logits', 'softmax'];
const FROM_STAGE: Record<string, string> = { temperature: 'softmax', prompt: 'prompt' };

function useProgress(): { active: string | null; reach: number } {
  const mode = useApp((s) => s.mode), frame = useApp((s) => s.journey.frame), step = useApp((s) => s.explore.steps.llm ?? 0), selected = useApp((s) => s.explore.selected);
  const frames = useJourney((s) => s.frames);
  if (mode === 'journey') {
    const { stage } = frames[Math.min(frame, frames.length - 1)], term = FROM_STAGE[stage.term] ?? stage.term, i = ORDER.indexOf(term);
    const past = STAGES.indexOf(stage) > STAGES.findIndex((s) => s.id === 'softmax');
    return { active: term, reach: past ? ORDER.length : i < 0 ? ORDER.length : i };
  }
  return { active: selected ?? (step > 0 ? STEPS.llm[step].term! : null), reach: ORDER.length };
}

function Dials({ rows, T, from, m }: { rows: number; T: number; from: number; m: Models }) {
  const pairs = [0, 2, 4, 6, 8];
  return (
    <>
      {Array.from({ length: rows }, (_, r) => pairs.map((p, c) => {
        const a = ropeAngle(from + r, p, m.gpt.headDim, m.gpt.cfg.ropeBase), y = ((rows - 1) / 2 - r) * PITCH, x = (c - 2) * 1.25, R = 0.33;
        const ring: V3[] = Array.from({ length: 21 }, (_, i) => [x + Math.cos((i / 20) * 6.2832) * R, y + Math.sin((i / 20) * 6.2832) * R, 0]);
        return <group key={`${r}-${c}`}><Wire points={ring} color={C.dim} opacity={0.35} width={1} /><Wire points={[[x, y, 0.05], [x + Math.cos(a) * R, y + Math.sin(a) * R, 0.05]]} color={C.data} opacity={1} width={2.4} /></group>;
      }))}
      <Label position={[0, -(rows * PITCH) / 2 - 0.55, 0]} size={0.38} color={C.dim}>{tr`позиції ${from}…${T - 1}; пари вимірів 1, 3, 5, 7, 9`}</Label>
    </>
  );
}

function Pipeline({ m, run }: { m: Models; run: Run }) {
  const { active, reach } = useProgress();
  const { layer, head } = useJourney();
  const t = run.steps[0].trace, L = t.layers[layer], d = m.gpt.cfg.dim, R = Math.min(MAX_ROWS, t.T), from = t.T - R, hd = m.gpt.headDim;
  const H = R * PITCH, frameH = H + 1;
  const labels = run.promptIds.slice(from).map((i) => showToken(m.tok.token(i)));
  const st = (id: string) => ({ active: active === id || (active === 'self-attention' && id === 'attention-matrix'), dim: ORDER.indexOf(id) > reach });
  const live = (id: string) => ORDER.indexOf(id) <= reach;

  const g = useMemo(() => {
    const pick = (a: Float32Array, cols: number, offset = 0, width = d) => { const o = new Float32Array(R * cols); for (let r = 0; r < R; r++) for (let c = 0; c < cols; c++) o[r * cols + c] = a[(from + r) * width + offset + c]; return o; };
    const attn = [0, 1, 2, 3].map((h) => { const o = new Float32Array(R * R); for (let r = 0; r < R; r++) for (let c = 0; c < R; c++) o[r * R + c] = L.attn[h * t.T * t.total + (from + r) * t.total + from + c]; return o; });
    return {
      embed: pick(t.embed, DIMS), norm1: pick(L.norm1, 12), q: pick(L.q, 9, head * hd), k: pick(L.k, 9, head * hd), v: pick(L.v, 9, head * hd), attn,
      mixed: [0, 1, 2, 3].map((h) => pick(L.attnOut, 4, h * hd)), attnOut: pick(L.attnOut, 12), norm2: pick(L.norm2, 7), ffnIn: pick(L.norm2, 9), ffnHid: pick(L.ffnHidden, 18, 0, 192), ffnOut: pick(L.ffnOut, 9), final: pick(t.finalNorm, DIMS),
    };
  }, [t, L, R, from, d, head, hd]);
  const lens = useMemo(() => lensOf({ m, run }), [m, run]);
  const { ranked } = run.steps[0].dist, picked = run.steps[0].picked, top = ranked.slice(0, 9), span = top[0].logit - ranked[ranked.length - 1].logit;
  const heat = { cell: PITCH - 0.12, gap: 0.12, depth: 0.7 };
  const lastRow = useMemo(() => (r: number) => r === R - 1, [R]);
  const xy = (x: number, y: number): V3 => [x, y, 0];

  return (
    <>
      {/* ---------- Полиця 1: вхід ---------- */}
      <Station at={xy(X.prompt, ROW.in)} size={[9, 6]} title="User Prompt" sub={tr("текст")} term="prompt" {...st('prompt')}>
        <Slab size={[8, 4, 0.4]} color={C.data} active={active === 'prompt'} />
        <Label position={[0, 0, 0.4]} size={run.prompt.length > 60 ? 0.42 : 0.62} maxWidth={7} billboard={false}>{run.prompt.length > 140 ? `${run.prompt.slice(0, 140)}…` : run.prompt}</Label>
      </Station>
      <Station at={xy(X.tokens, ROW.in)} size={[6.4, frameH]} title="Tokenization" sub={tr`${run.promptIds.length} токенів`} term="tokenization" {...st('tokenization')}>
        {labels.map((s, i) => (
          <group key={i} position={[0, ((R - 1) / 2 - i) * PITCH, 0]}>
            <Slab size={[Math.min(5.8, Math.max(1.2, s.length * 0.31 + 0.6)), PITCH - 0.14, 0.35]} color={s.startsWith('<') ? C.warn : C.data} active={active === 'tokenization'} />
            <Label mono position={[0, 0, 0.25]} size={0.42} billboard={false}>{s}</Label>
          </group>
        ))}
        {from > 0 && <Label position={[0, H / 2 + 0.1, 0]} size={0.34} color={C.dim}>{tr`показано останні ${R}`}</Label>}
      </Station>
      <Station at={xy(X.ids, ROW.in)} size={[3.4, frameH]} title="Token IDs" sub={tr("номери")} term="token-ids" {...st('token-ids')}>
        {run.promptIds.slice(from).map((id, i) => <Label key={i} mono position={[0, ((R - 1) / 2 - i) * PITCH, 0]} size={0.54} color={C.data} billboard={false}>{id}</Label>)}
      </Station>
      <Station at={xy(X.embed, ROW.in)} size={[9, frameH]} title="Embeddings" sub={tr`[${t.T} × 96], показано ${DIMS} вимірів`} term="embeddings" {...st('embeddings')}>
        <Heat data={g.embed} rows={R} cols={DIMS} cellW={0.29} {...heat} />
      </Station>
      <Station at={xy(X.rope, ROW.in)} size={[7.6, frameH]} title="Positional Information" sub={tr("RoPE: кут залежить від позиції")} term="positional" {...st('positional')}>
        <Dials rows={R} T={t.T} from={from} m={m} />
      </Station>
      <Link points={[[X.prompt + 4.6, ROW.in, 0], [X.tokens - 3.4, ROW.in, 0]]} active={live('tokenization')} count={3} />
      <Link points={[[X.tokens + 3.3, ROW.in, 0], [X.ids - 1.8, ROW.in, 0]]} active={live('token-ids')} count={3} />
      <Link points={[[X.ids + 1.8, ROW.in, 0], [X.embed - 4.7, ROW.in, 0]]} active={live('embeddings')} count={3} />
      <Link points={[[X.embed + 4.7, ROW.in, 0], [X.rope - 4, ROW.in, 0]]} active={live('positional')} count={3} />
      <Link points={[[X.rope + 4, ROW.in, 0], [X.rope + 9, ROW.in - 3, -4], [X.rope + 4, ROW.in - 9.6, -7], [X.norm1, 11.4, -7], [X.norm1 - 4.6, 6, -3], [X.norm1 - 2.6, 0, 0]]} active={live('norm')} count={12} speed={0.12} />

      {/* ---------- Полиця 2: один шар Transformer ---------- */}
      <Frame3D size={[74, 17, 0]} color={C.attn} opacity={0.22} />
      <Label position={[-36.4, 9.4, 0]} anchor="left" size={0.8} color={C.attn}>{tr`Transformer, шар ${layer + 1} з 4`}</Label>
      <Station at={xy(X.norm1, 0)} size={[4, frameH]} title="RMSNorm" term="norm" color={C.soft} {...st('norm')}><Heat data={g.norm1} rows={R} cols={12} cellW={0.22} {...heat} /></Station>
      {([['Query', g.q, X.q, C.data], ['Key', g.k, X.k, C.attn], ['Value', g.v, X.v, C.learn]] as const).map(([name, data, x, color]) => (
        <Station key={name} at={xy(x, 0)} size={[4, frameH]} title={name} sub={`x · W_${name[0]}`} term="qkv" color={color} {...st('qkv')}><Heat data={data} rows={R} cols={9} cellW={0.32} {...heat} /></Station>
      ))}
      <Station at={xy(X.matrix, 0)} size={[Math.max(6, H + 1), frameH]} title="Attention Matrix" sub={tr`голова ${head + 1} попереду, інші позаду`} term="attention-matrix" color={C.attn} {...st('attention-matrix')}>
        {[0, 1, 2, 3].map((h) => {
          const z = (h - head + 4) % 4;
          return <Heat key={h} data={g.attn[h]} rows={R} cols={R} cell={PITCH - 0.12} gap={0.12} depth={0.9} scale="attn" max={1} position={[z * 1.5, z * 0.12, -z * 2.6]} opacity={z ? 0.28 : 1} />;
        })}
        {labels.map((s, i) => <Label key={i} mono position={[-H / 2 - 0.35, ((R - 1) / 2 - i) * PITCH, 0]} anchor="right" size={0.34} color={i === R - 1 ? C.ink : C.dim} billboard={false}>{s}</Label>)}
      </Station>
      <Station at={xy(X.heads, 0)} size={[6.6, frameH]} title="Multi-Head" sub={tr("4 голови → W_O")} term="multi-head" color={C.attn} {...st('multi-head')}>
        {g.mixed.map((x, h) => <Heat key={h} data={x} rows={R} cols={4} cellW={0.24} {...heat} position={[(h - 1.5) * 1.55, 0, 0]} />)}
      </Station>
      <Station at={xy(X.norm2, 0)} size={[3, frameH]} title="RMSNorm" term="norm" color={C.soft} {...st('norm')} dim={reach < ORDER.indexOf('ffn')}><Heat data={g.norm2} rows={R} cols={7} cellW={0.24} {...heat} /></Station>
      <Station at={xy(X.ffn, 0)} size={[11.4, frameH]} title="Feed Forward" sub="96 → 192 → 96" term="ffn" color={C.warn} {...st('ffn')}>
        <Heat data={g.ffnIn} rows={R} cols={9} cellW={0.14} {...heat} position={[-4.4, 0, 0]} />
        <Heat data={g.ffnHid} rows={R} cols={18} cellW={0.18} {...heat} />
        <Heat data={g.ffnOut} rows={R} cols={9} cellW={0.14} {...heat} position={[4.4, 0, 0]} />
        {[-1, 1].map((s) => [-1, 1].map((v) => <Wire key={`${s}${v}`} points={[[s * 3.4, v * H * 0.3, 0], [s * 2.4, v * H * 0.48, 0]]} color={C.warn} opacity={0.5} />))}
      </Station>
      {([X.add1, X.add2] as const).map((x, i) => (
        <Station key={x} at={xy(x, 0)} size={[2.2, 2.2]} title="" term="residual" color={C.learn} {...st('residual')} dim={reach < ORDER.indexOf(i ? 'ffn' : 'residual')}>
          <Orb r={0.95} color={C.learn} opacity={1} /><Label size={1.3} color={C.learn} position={[0, 0.05, 0.2]}>+</Label>
        </Station>
      ))}
      {([[[X.norm1 - 3, 0, 0], [X.norm1 - 3, 7.4, 0], [X.add1, 7.4, 0], [X.add1, 1.1, 0]], [[X.add1 + 0.8, 0.8, 0], [X.add1 + 1.4, 7.4, 0], [X.add2, 7.4, 0], [X.add2, 1.1, 0]]] as V3[][]).map((p, i) => (
        <Link key={i} points={p} color={C.learn} width={active === 'residual' ? 4 : 2.4} opacity={0.6} active={reach >= ORDER.indexOf('residual')} count={9} speed={0.14} />
      ))}
      <Label position={[-9, 8, 0]} size={0.46} color={C.learn}>{tr('residual: вхід проходить повз блок і додається')}</Label>
      {([[X.norm1 + 2.1, X.q - 2.1, 'qkv'], [X.v + 2.1, X.matrix - H / 2 - 2.4, 'attention-matrix'], [X.matrix + H / 2 + 0.6, X.heads - 3.4, 'multi-head'], [X.heads + 3.4, X.add1 - 1, 'residual'], [X.add1 + 1, X.norm2 - 1.6, 'ffn'], [X.norm2 + 1.6, X.ffn - 5.8, 'ffn'], [X.ffn + 5.8, X.add2 - 1, 'ffn']] as const).map(([a, b, id], i) => <Link key={i} points={[[a, 0, 0], [b, 0, 0]]} color={C.attn} active={live(id)} count={3} />)}
      <Fade show max={live('qkv') ? 1 : 0.16}>
        <group position={[-17.5, -7, 0]}>
          <Slab size={[9.4, 1.3, 0.5]} color={C.warn} /><Label position={[0, 0, 0.4]} size={0.42} billboard={false}>{tr`KV Cache: ${t.T} записів`}</Label>
          <Link points={arc([-2.5, H / 2 - H + 1.8, 0], [-2, 0.8, 0])} color={C.warn} count={2} /><Link points={arc([2.5, H / 2 - H + 1.8, 0], [2, 0.8, 0])} color={C.warn} count={2} />
        </group>
      </Fade>
      <Link points={[[X.add2 + 1, 0, 0], [X.add2 + 5, -3, -4], [X.add2, -10.6, -7], [X.stack - 2, -10.6, -7], [X.stack - 7.6, -15, -3], [X.stack - 4.6, ROW.out, 0]]} color={C.attn} active={live('transformer-layer')} count={12} speed={0.12} />

      {/* ---------- Полиця 3: вихід ---------- */}
      <Station at={xy(X.stack, ROW.out)} size={[8.6, 9.6]} title={tr("Шари × 4")} sub={tr("logit lens: здогад після кожного шару")} term="transformer-layer" color={C.attn} {...st('transformer-layer')}>
        {lens.map((l, i) => (
          <group key={i} position={[0, (1.5 - i) * 2.1, 0]}>
            <Slab size={[7.6, 1.4, 1.8]} color={C.attn} active={active === 'transformer-layer' || i === layer} />
            <Label position={[-3.4, 0, 1.15]} anchor="left" size={0.44} billboard={false}>{tr`Шар ${i + 1}`}</Label>
            <Label mono position={[3.4, 0, 1.15]} anchor="right" size={0.44} color="#ffffff" billboard={false}>{`${showToken(m.tok.token(l.id))} ${pct(l.p)}`}</Label>
          </group>
        ))}
      </Station>
      <Station at={xy(X.hidden, ROW.out)} size={[9, frameH]} title="Hidden States" sub={tr("останній рядок передбачає токен")} term="hidden-states" {...st('hidden-states')}><Heat data={g.final} rows={R} cols={DIMS} cellW={0.29} {...heat} mask={lastRow} /></Station>
      <Station at={xy(X.logits, ROW.out)} size={[10, 9.6]} title="Output Logits" sub={tr("768 оцінок, показано 9 найвищих")} term="logits" color={C.attn} {...st('logits')}>
        <HBars position={[-1.4, 0, 0]} w={4.2} h={0.92} bars={top.map((c) => ({ label: showToken(m.tok.token(c.id)), value: (c.logit - ranked[ranked.length - 1].logit) / span, text: c.logit.toFixed(1), color: C.attn }))} />
      </Station>
      <Station at={xy(X.softmax, ROW.out)} size={[10, 9.6]} title="Softmax" sub={`T = ${run.params.temperature}, Top-K = ${run.params.topK || '∞'}, Top-P = ${run.params.topP}`} term="softmax" color={C.learn} {...st('softmax')}>
        <HBars position={[-1.4, 0, 0]} w={4.2} h={0.92} bars={top.map((c) => ({ label: showToken(m.tok.token(c.id)), value: c.keptP ? c.final : c.tempered, ghost: c.base, text: c.keptP ? pct(c.final) : '—', color: c.id === picked.id ? C.learn : C.data, dim: !c.keptP }))} />
      </Station>
      <Station at={xy(X.pick, ROW.out)} size={[5, 5]} title="Sampling" sub={tr("вибір токена")} term="sampling" color={C.learn} active={active === 'sampling'} dim={reach < ORDER.length}>
        <Spin speed={0.4}><Orb r={1.7} color={C.learn} opacity={1.1} base={0.1} /></Spin><Label mono size={0.62} position={[0, 0, 0.5]}>{showToken(m.tok.token(picked.id))}</Label>
      </Station>
      <Station at={xy(X.response, ROW.out)} size={[9.6, 7]} title="Generated Response" sub={tr`${run.steps.length} кроків циклу`} term="response" color={C.learn} dim={reach < ORDER.length}>
        <Slab size={[9, 5.6, 0.4]} color={C.learn} /><Label position={[0, 0, 0.4]} size={run.text.length > 130 ? 0.36 : 0.44} maxWidth={8} billboard={false}>{run.text || tr('(порожньо)')}</Label>
      </Station>
      {([[X.stack + 4.4, X.hidden - 4.7, 'hidden-states'], [X.hidden + 4.7, X.logits - 5.2, 'logits'], [X.logits + 5.2, X.softmax - 5.2, 'softmax'], [X.softmax + 5.2, X.pick - 1.9, 'x'], [X.pick + 1.9, X.response - 5, 'x']] as const).map(([a, b, id], i) => <Link key={i} points={[[a, ROW.out, 0], [b, ROW.out, 0]]} color={C.learn} active={id === 'x' ? reach >= ORDER.length : live(id)} count={3} />)}
      <Link points={[[X.pick, ROW.out - 2.8, 0], [X.pick, ROW.out - 7.5, 0], [-40, ROW.out - 7.5, 0], [-42, 0, -2], [-40, ROW.in + 7, 0], [X.tokens, ROW.in + 7, 0], [X.tokens, ROW.in + frameH / 2 + 1.7, 0]]} color={C.learn} active={reach >= ORDER.length} count={16} speed={0.07} opacity={0.45} />
      <Label position={[-10, ROW.out - 6.9, 0]} size={0.6} color={C.learn} opacity={reach >= ORDER.length ? 1 : 0.2}>{tr('авторегресійний цикл: обраний токен дописується до входу')}</Label>
    </>
  );
}

export function LlmWorld() {
  const m = useModels((s) => s.models), run = useRun((s) => s.run);
  return m && run ? <Pipeline m={m} run={run} /> : null;
}
