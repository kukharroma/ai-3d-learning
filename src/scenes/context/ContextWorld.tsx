/** Контекст як скляна труба: ширина — ліміт вікна, блоки — токени. */
import { tr } from '../../i18n/index.ts';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import { Color, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import type { Segment } from '../../engine/context';
import { createRng } from '../../engine/rng';
import { useApp } from '../../store/app';
import { useModels } from '../../store/models';
import { useRun } from '../../store/run';
import type { V3 } from '../../three/camera';
import { damp } from '../../three/clock';
import { arc, Fade, Frame3D, Label, Link, Orb, Pick, Slab, Spin, Swarm, useFade, Wire } from '../../three/kit';
import { C } from '../../three/palette';
import { fmt } from './ContextHud';
import { POS, TUBE_H, TUBE_W } from './layout';
import { KIND, useContextLab, useContextView } from './store';

type Fate = 'kept' | 'dropped' | 'compacted' | 'over';
/** Блок токенів: плавно змінює місце, ширину та прозорість. */
function Block({ s, x, w, fate }: { s: Segment; x: number; w: number; fate: Fate }) {
  const g = useRef<Group>(null), box = useRef<Mesh>(null), fade = useFade(), [hover, setHover] = useState(false), k = KIND[s.kind];
  const gone = fate === 'dropped' || fate === 'compacted', y = fate === 'dropped' ? -6 : fate === 'compacted' ? 3.9 : 0, h = TUBE_H - 0.9;
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05), b = box.current;
    if (!g.current || !b) return;
    if (!g.current.userData.born) { g.current.userData.born = true; g.current.position.set(x + w / 2, 7, 0); b.scale.set(w, h, 1.6); }
    g.current.position.x = damp(g.current.position.x, x + w / 2, 5, d);
    g.current.position.y = damp(g.current.position.y, y, 5, d);
    b.scale.x = damp(b.scale.x, Math.max(0.05, w - 0.07), 6, d);
    b.scale.y = damp(b.scale.y, gone ? h * 0.4 : h, 6, d);
    const m = b.material as MeshBasicMaterial;
    m.opacity = damp(m.opacity, (gone ? 0.16 : hover ? 0.95 : 0.7) * fade.value, 6, d);
  });
  const color = fate === 'over' || fate === 'dropped' ? C.err : k.color, open = useApp((st) => st.openTerm);
  return (
    <group ref={g}>
      <mesh ref={box} onPointerOver={(e) => { e.stopPropagation(); setHover(true); }} onPointerOut={() => setHover(false)} onClick={(e) => { if (e.delta > 4) return; e.stopPropagation(); open(k.term); }}><boxGeometry /><meshBasicMaterial color={color} transparent opacity={0} toneMapped={false} /></mesh>
      {w > 2.1 && !gone && <Label position={[0, 0.35, 0.9]} size={Math.min(0.62, w / k.title.length / 0.6)} color={C.void} billboard={false}>{k.title}</Label>}
      {w > 2.1 && !gone && <Label mono position={[0, -0.55, 0.9]} size={0.4} color={C.void} billboard={false}>{fmt(s.tokens)}</Label>}
      {hover && <Label position={[0, TUBE_H / 2 + 0.9, 1]} size={0.5} maxWidth={16} color="#ffffff">{tr`${k.title}: ${s.label} (${fmt(s.tokens)} ток.)`}</Label>}
    </group>
  );
}

function Weights({ hot }: { hot: boolean }) {
  const pts = useMemo(() => { const r = createRng(4); return Array.from({ length: 220 }, () => { const u = r() * 2 - 1, a = r() * 6.2832, k = 2.6 * Math.cbrt(r()), q = Math.sqrt(1 - u * u); return [Math.cos(a) * q * k, u * k, Math.sin(a) * q * k] as V3; }); }, []);
  const a = useMemo(() => new Color(C.attn), []), b = useMemo(() => new Color(C.data), []);
  return <><Spin speed={0.12}><Swarm n={pts.length} sphere still step={(i, _, o) => { o.p = pts[i]; o.s = [0.11, 0.11, 0.11]; o.c.copy(i % 3 ? a : b); }} /></Spin><Orb r={3} color={C.attn} opacity={hot ? 1.3 : 0.6} /></>;
}

export function ContextWorld() {
  const v = useContextView(), { fit } = v, { notes, source } = useContextLab(), step = useApp((s) => s.explore.steps.context ?? 0), run = useRun((s) => s.run), m = useModels((s) => s.models);
  const unit = TUBE_W / v.window, x0 = -TUBE_W / 2, resW = v.reserve * unit;
  const all = [...fit.kept, ...fit.dropped, ...fit.compacted].filter((s, i, a) => a.findIndex((y) => y.id === s.id) === i);
  const layout = useMemo(() => {
    const at = new Map<number, { x: number; w: number; fate: Fate }>();
    let used = 0;
    for (const s of fit.kept) { at.set(s.id, { x: x0 + used * unit, w: s.tokens * unit, fate: fit.error && used + s.tokens > fit.budget ? 'over' : 'kept' }); used += s.tokens; }
    let d = 0;
    for (const s of fit.dropped) { at.set(s.id, { x: x0 + d * unit, w: s.tokens * unit, fate: 'dropped' }); d += s.tokens; }
    d = 0;
    for (const s of fit.compacted) { at.set(s.id, { x: x0 + d * unit, w: s.tokens * unit, fate: 'compacted' }); d += s.tokens; }
    return at;
  }, [fit, unit, x0]);
  const usedX = x0 + fit.used * unit, live = !fit.error && fit.used > 0, [tx, ty] = POS.tube, hot = (s: string) => source === s;
  const ltm = step >= 10 || notes.length > 0 || hot('memory');
  return (
    <>
      {/* Труба контексту */}
      <group position={POS.tube}>
        <Frame3D size={[TUBE_W, TUBE_H, 2.4]} color={fit.error ? C.err : hot('context') ? '#ffffff' : C.data} opacity={0.55} />
        <Slab size={[TUBE_W, TUBE_H, 2.2]} color={fit.error ? C.err : C.data} opacity={0.12} />
        <group position={[TUBE_W / 2 - resW / 2, 0, 0]}><Slab size={[Math.max(0.1, resW), TUBE_H - 0.3, 1.8]} color={C.learn} opacity={0.3} />{resW > 2.4 && !fit.error && <><Label position={[0, 0.35, 1.1]} size={0.46} color={C.learn} billboard={false}>{tr('відповідь')}</Label><Label mono position={[0, -0.5, 1.1]} size={0.38} color={C.learn} billboard={false}>{fmt(v.reserve)}</Label></>}</group>
        <Wire points={[[TUBE_W / 2 - resW, -TUBE_H / 2 - 0.9, 1.3], [TUBE_W / 2 - resW, TUBE_H / 2 + 0.6, 1.3]]} color={C.learn} width={2} opacity={0.9} />
        {all.map((s) => { const p = layout.get(s.id)!; return <Block key={s.id} s={s} {...p} />; })}
        <Pick term="context-window"><Label position={[x0, TUBE_H / 2 + (fit.compacted.length ? 3.4 : 0.9), 0]} anchor="left" size={0.8}>Context Window</Label></Pick>
        <Label mono position={[TUBE_W / 2, TUBE_H / 2 + 0.9, 0]} anchor="right" size={0.62} color={C.soft}>{tr`${fmt(v.window)} токенів`}</Label>
        {[0, 0.25, 0.5, 0.75, 1].map((k) => <Label key={k} mono position={[x0 + k * TUBE_W, -TUBE_H / 2 - 0.6, 1]} size={0.36} color={C.dim}>{fmt(v.window * k)}</Label>)}
        {fit.error && <Label position={[0, -TUBE_H / 2 - 1.8, 1]} size={0.62} color={C.err}>{tr`Помилка: зайвих ${fmt(fit.overflow)} токенів, запит не виконано`}</Label>}
        {fit.dropped.length > 0 && <Label position={[x0, -TUBE_H / 2 - 1.8, 1]} anchor="left" size={0.5} color={C.err}>{tr`викинуто: ${fit.dropped.length}`}</Label>}
        {fit.compacted.length > 0 && <Label position={[x0 + 9.4, TUBE_H / 2 + 3.4, 0]} anchor="left" size={0.5} color={C.soft}>{tr`стиснуто сегментів: ${fit.compacted.length}`}</Label>}
      </group>

      {/* Модель над трубою */}
      <group position={POS.llm}>
        <Pick term="llm">{(h) => <><Spin speed={0.25}><Orb r={2.2} color={C.data} opacity={h || live ? 1.3 : 0.6} base={0.1} /></Spin><Label size={0.85}>LLM</Label><Label position={[0, -2.8, 0]} size={0.44} color={C.dim}>{tr('щоразу читає все від початку')}</Label></>}</Pick>
      </group>
      <Link points={[[usedX / 2 + x0 / 2 + tx, ty + TUBE_H / 2 + 0.2, 0], [usedX / 2 + x0 / 2, 10.5, 0], [-1.6, 14.8, 0]]} color={C.data} active={live} count={7} size={0.45} />
      <Link points={[[2.2, 16.5, 0], [9, 16.5, 0]]} color={C.learn} active={live} count={3} size={0.45} />
      <group position={POS.answer}><Slab size={[11, 3, 0.4]} color={fit.error ? C.err : C.learn} dim={!live} /><Label position={[0, 0, 0.4]} size={0.5} maxWidth={10} billboard={false}>{fit.error ? '400: prompt is too long' : v.journey ? (run && m ? tr`до ${fmt(v.reserve)} токенів відповіді` : '…') : live ? tr('Output tokens: з’являються по одному') : tr('чекає на вхід')}</Label></group>
      {!v.journey && <Link points={[[15, 14.9, 0], [16, 11, 0], [Math.min(17, usedX + 1), ty + TUBE_H / 2 + 0.2, 0]]} color={C.learn} active={live} count={4} opacity={0.2} />}

      {/* Знання у вагах */}
      <group position={POS.weights}>
        <Pick term="weights-biases">{(h) => <><Weights hot={h || hot('weights') || hot('finetune')} /><Label position={[0, 3.7, 0]} size={0.66}>{tr('Знання у вагах')}</Label><Label position={[0, -3.6, 0]} size={0.42} color={C.dim}>{hot('finetune') ? tr('fine-tuning змінює їх назавжди') : tr('заморожені після навчання')}</Label></>}</Pick>
      </group>
      <Link points={[[-11.8, 16.5, -1.5], [-2.3, 16.5, 0]]} color={C.attn} count={3} />

      {/* Зовнішня пам’ять і документи */}
      <Fade show={!v.journey}>
        {([['ltm', 'Long-term Memory', 'long-term-memory', C.warn, ltm, notes.length ? notes : [tr('нотатки між сесіями')]], ['docs', tr('Документи (RAG)'), 'rag', C.attn, hot('rag') || v.segments.some((s) => s.kind === 'docs'), [tr('база знань, код, wiki')]]] as const).map(([key, title, term, color, on, lines]) => (
          <group key={key} position={POS[key]}>
            <Pick term={term}>{(h) => <><Slab size={[13, 4, 1.2]} color={color} hover={h} dim={!on && !h} opacity={0.9} />{on && <Frame3D size={[13.3, 4.3, 1.3]} color={color} opacity={0.9} />}</>}</Pick>
            <Label position={[0, 1.1, 0.8]} size={0.62} billboard={false}>{title}</Label>
            {lines.map((t, i) => <Label key={i} position={[0, 0.1 - i * 0.85, 0.8]} size={0.46} maxWidth={12} color={C.soft} billboard={false}>{t}</Label>)}
            <Link points={arc([key === 'ltm' ? -3 : 3, 2.2, 0], [key === 'ltm' ? 1 : -1, 10.6, 0], [key === 'ltm' ? -1.4 : 1.4, 0, 0])} color={color} active={on} count={4} />
            {key === 'ltm' && <Link points={arc([-6, 10.6, 0], [-5, 2.2, 0], [-1.2, 0, 0])} color={color} active={ltm} count={3} />}
          </group>
        ))}
      </Fade>
    </>
  );
}
