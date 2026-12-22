import { tr } from '../../i18n/index.ts';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { InstancedMesh, type MeshBasicMaterial, Object3D, Color } from 'three';
import { showToken } from '../../engine/tokenizer';
import { useJourney } from '../../journey/store';
import { useApp } from '../../store/app';
import { type Models, useModels } from '../../store/models';
import { type Run, useRun, visibleTokens } from '../../store/run';
import type { V3 } from '../../three/camera';
import { damp } from '../../three/clock';
import { arc, Glide, HBars, Label, Link, Orb, Slab, Spin, Station, useFade, Wire } from '../../three/kit';
import { C } from '../../three/palette';
import { pct } from '../../ui/viz';
import { COL, DIST_X, LAST_X, LAYER_H, VISIBLE } from './layout';

/** Крок генерації, спільна логіка для Explore (крок програвача) і Journey (кадр timeline). */
export function useGenStep(run: Run | null): number {
  const mode = useApp((s) => s.mode), step = useApp((s) => s.explore.steps.generate ?? 0), frame = useApp((s) => s.journey.frame), frames = useJourney((s) => s.frames);
  const i = mode === 'explore' ? step : (frames[Math.min(frame, frames.length - 1)]?.gen ?? 0);
  return Math.min(i, (run?.steps.length ?? 1) - 1);
}

const o = new Object3D(), col = new Color(), GREEN = new Color('#1c8f63'), CYAN = new Color('#8fe6ff');
/** Кубики K/V: зелені взято з кешу, блакитні обчислено на цьому кроці. */
function KvCells({ count, fresh }: { count: number; fresh: number }) {
  const ref = useRef<InstancedMesh>(null), fade = useFade(), heat = useRef(new Float32Array(VISIBLE * 4));
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    (mesh.material as MeshBasicMaterial).opacity = fade.value;
    for (let c = 0; c < VISIBLE; c++) for (let l = 0; l < 4; l++) {
      const i = c * 4 + l, on = c < count, isNew = c < fresh;
      heat.current[i] = damp(heat.current[i], isNew ? 1 : 0, 6, 0.016);
      const s = on ? 0.42 + heat.current[i] * 0.26 : 0.0001;
      o.position.set(LAST_X - c * COL, (l + 1) * LAYER_H, 0);
      o.scale.set(s * 1.7, s, s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, col.copy(GREEN).lerp(CYAN, heat.current[i]));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, VISIBLE * 4]} frustumCulled={false} raycast={() => null}><boxGeometry /><meshBasicMaterial transparent toneMapped={false} /></instancedMesh>;
}

function Tower({ m, run }: { m: Models; run: Run }) {
  const gen = useGenStep(run), { head } = useJourney(), selected = useApp((s) => s.explore.selected);
  const s = run.steps[gen], ids = visibleTokens(run, gen), shown = ids.slice(-VISIBLE), n = shown.length, off = ids.length - n;
  const fresh = gen === 0 ? n : 1;
  // Attention останнього токена в кожному шарі: куди він дивиться серед видимих
  const beams = useMemo(() => s.trace.layers.map((l, li) => {
    const { T, total } = s.trace, row = head * T * total + (T - 1) * total;
    return shown.map((_, i) => ({ i, w: l.attn[row + off + i], pts: arc([LAST_X, (li + 1) * LAYER_H, 0], [LAST_X - (n - 1 - i) * COL, li * LAYER_H + (li ? 0 : 0.5), 0], [0, 0.4, 1.6]) })).filter((b) => b.w > 0.04);
  }), [s, head, n, off]); // eslint-disable-line
  const top = s.dist.ranked.slice(0, 10), tok = (id: number) => showToken(m.tok.token(id)), eos = s.picked.id === m.tok.id('<eos>');
  const text = m.tok.decode(run.steps.slice(0, gen).map((x) => x.picked.id));
  return (
    <>
      <Label position={[LAST_X - ((VISIBLE - 1) * COL) / 2, 16.4, 0]} size={0.44} color={C.dim}>{tr('Згенерований текст')}</Label>
      <Label position={[LAST_X - ((VISIBLE - 1) * COL) / 2, 15.8, 0]} size={0.62} maxWidth={26} anchorY="top" color={C.ink}>{(text || '…') + (eos ? '  ■' : '')}</Label>
      {/* Токени входу */}
      {shown.map((id, i) => {
        const k = n - 1 - i, isGen = off + i >= run.promptIds.length;
        return (
          <Glide key={off + i} to={[LAST_X - k * COL, 0, 0]} from={k === 0 && gen > 0 ? [DIST_X + 5, 6, 2] : undefined}>
            <Slab size={[COL - 0.14, 0.86, 0.5]} color={k === 0 ? C.data : isGen ? C.learn : C.soft} active={k === 0} />
            <Label mono position={[0, 0, 0.35]} size={Math.min(0.36, (COL - 0.3) / Math.max(1, tok(id).length) / 0.62)} billboard={false}>{tok(id)}</Label>
            <Wire points={[[0, 0.45, 0], [0, 4 * LAYER_H, 0]]} color={k === 0 ? C.data : C.dim} opacity={k === 0 ? 0.7 : 0.13} width={1} />
          </Glide>
        );
      })}
      {off > 0 && <Label position={[LAST_X - VISIBLE * COL + 0.2, 0, 0]} anchor="right" size={0.42} color={C.dim}>{tr`ще ${off} ←`}</Label>}
      <KvCells count={n} fresh={fresh} />
      {[1, 2, 3, 4].map((l) => <Label key={l} position={[LAST_X - VISIBLE * COL + 0.1, l * LAYER_H, 0]} anchor="right" size={0.46} color={C.attn}>{tr`Шар ${l}`}</Label>)}
      {beams.map((layer, li) => layer.map((b) => <Wire key={`${gen}-${li}-${b.i}`} points={b.pts} color={C.attn} opacity={Math.min(1, 0.12 + b.w)} width={0.8 + b.w * 4} />))}
      <Label position={[LAST_X - ((VISIBLE - 1) * COL) / 2, -1.6, 0]} size={0.46} color={C.soft}>{gen === 0 ? tr`Prefill: ${s.trace.T} токенів проходять паралельно` : tr`Decode: 1 новий токен, ${s.trace.pos0} узято з KV cache`}</Label>

      {/* Розподіл і вибір */}
      <Link points={arc([LAST_X + 0.5, 4 * LAYER_H, 0], [DIST_X - 1.4, 8, 0], [0.6, 0.6, 0])} color={C.learn} count={4} />
      <Station at={[DIST_X + 5, 6, 0]} size={[13, 11.4]} title={tr("Наступний токен")} sub={tr`кандидатів після відсікання: ${s.dist.kept} з ${s.dist.ranked.length}`} term="sampling" color={C.learn} active={!!selected && ['sampling', 'temperature', 'top-k', 'top-p'].includes(selected)}>
        <HBars position={[-2.4, 0, 0]} w={6.2} h={1.02} bars={top.map((c) => ({ label: tok(c.id), value: c.keptP ? c.final : c.tempered, ghost: c.base, text: c.keptP ? pct(c.final) : tr('відсічено'), color: c.id === s.picked.id ? C.learn : C.data, dim: !c.keptP }))} />
      </Station>
      <group position={[DIST_X + 5, -2.6, 0]}>
        <Spin speed={0.5}><Orb r={1.25} color={eos ? C.warn : C.learn} opacity={1.2} base={0.12} /></Spin>
        <Label mono size={0.5} position={[0, 0, 0.6]}>{tok(s.picked.id)}</Label>
        <Label size={0.4} color={C.dim} position={[1.6, 0, 0]} anchor="left">{tr`випало ${s.picked.roll.toFixed(3)}`}</Label>
      </group>
      <Link points={[[DIST_X + 5, 0.1, 0], [DIST_X + 5, -1.3, 0]]} color={C.learn} count={2} />
      <Link points={[[DIST_X + 3.7, -2.6, 0], [LAST_X + 4, -3.2, 0], [LAST_X, -2.6, 0], [LAST_X, -0.5, 0]] as V3[]} color={eos ? C.warn : C.learn} active={!eos} count={5} />
      {eos && <Label position={[LAST_X + 3, -4.2, 0]} size={0.44} color={C.warn}>{tr('<eos>: генерацію завершено')}</Label>}
    </>
  );
}

export function GenerateWorld() {
  const m = useModels((s) => s.models), run = useRun((s) => s.run);
  return m && run ? <Tower m={m} run={run} /> : null;
}
