/** Документи → фрагменти → векторний простір → знайдене → промпт → відповідь. */
import { tr } from '../../i18n/index.ts';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Color, InstancedMesh, type MeshBasicMaterial, Object3D } from 'three';
import { DOCS } from '../../engine/kb';
import { RELEVANCE_THRESHOLD } from '../../engine/rag';
import { CLUSTERS } from '../../engine/semantics';
import { useApp } from '../../store/app';
import { useRag } from '../../store/rag';
import type { V3 } from '../../three/camera';
import { damp } from '../../three/clock';
import { arc, Fade, Glide, HBars, Label, Link, Orb, Pick, Slab, Station, useFade, useHover, Wire } from '../../three/kit';
import { C } from '../../three/palette';
import { DOCS_X, OUT_X, SPACE_R } from './layout';
import { useRagView, type RagView } from './useRagView';

const o = new Object3D(), col = new Color();
export const CELL_COLORS = ['#5cd6ff', '#a486ff', '#4ef0a8', '#ffc857', '#ff8fd0', '#ff9f6b', '#9be7ff', '#d4ff7a', '#c9b8ff', '#ffd9a0'];
interface Dot { at: V3; r: number; color: string; dim?: boolean }
/** Точки простору з наведенням і кліком. */
function Dots({ dots, box, onHover, onPick }: { dots: Dot[]; box?: boolean; onHover: (i: number | null) => void; onPick: (i: number) => void }) {
  const ref = useRef<InstancedMesh>(null), fade = useFade(), k = useRef(new Float32Array(0)), { bind } = useHover();
  if (k.current.length !== dots.length) k.current = new Float32Array(dots.length);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    (m.material as MeshBasicMaterial).opacity = fade.value;
    dots.forEach((d, i) => {
      const v = (k.current[i] = damp(k.current[i], d.dim ? 0.25 : 1, 8, 0.016));
      o.position.set(...d.at); o.scale.setScalar(d.r * (0.6 + 0.4 * v)); o.rotation.set(box ? 0.6 : 0, box ? 0.7 : 0, 0); o.updateMatrix();
      m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.set(d.color).multiplyScalar(0.12 + 0.88 * v));
    });
    o.rotation.set(0, 0, 0);
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (!m.boundingSphere || m.userData.n !== dots) { m.computeBoundingSphere(); m.userData.n = dots; }
  });
  return (
    <instancedMesh key={dots.length} ref={ref} args={[undefined, undefined, dots.length]} {...bind} onPointerMove={(e) => { e.stopPropagation(); onHover(e.instanceId ?? null); }} onPointerOut={() => { bind.onPointerOut(); onHover(null); }} onClick={(e) => { if (e.delta > 4) return; e.stopPropagation(); if (e.instanceId !== undefined) onPick(e.instanceId); }}>
      {box ? <boxGeometry /> : <sphereGeometry args={[0.5, 12, 12]} />}
      <meshBasicMaterial transparent toneMapped={false} />
    </instancedMesh>
  );
}

function Space({ v }: { v: RagView }) {
  const { r, space, reach, near, query } = v, [hw, setHw] = useState<number | null>(null), [hc, setHc] = useState<number | null>(null);
  const set = useRag((s) => s.set), journey = useApp((s) => s.mode === 'journey');
  // Фрагменти одного документа майже збігаються за змістом, тож злегка розсуваємо їх по спіралі
  const pos = useMemo(() => r.chunks.map((c, i): V3 => { const p = space.at(c.vec), a = i * 2.4, k = 0.55 + (i % 3) * 0.3; return [p[0] + Math.cos(a) * k, p[1] + Math.sin(a) * k, p[2] + ((i % 5) - 2) * 0.3]; }), [r.chunks, space]), q = useMemo(() => { const p = space.at(r.q); return [p[0], p[1], p[2] + 1.6] as V3; }, [space, r.q]);
  const hits = new Map(r.found.hits.map((h) => [h.chunk.id, h.score]));
  const searching = reach >= 5, probing = reach >= 7;
  const words = useMemo<Dot[]>(() => space.words.map((w) => ({ at: w.at, r: 0.26, color: w.color })), [space]);
  const chunks: Dot[] = r.chunks.map((c, i) => ({ at: pos[i], r: hits.has(c.id) && probing ? 0.85 : 0.55, color: reach >= 4 ? CELL_COLORS[r.index.assign[i] % CELL_COLORS.length] : '#ffffff', dim: probing && !r.found.probed.includes(r.index.assign[i]) }));
  const centers = useMemo(() => CLUSTERS.map((c) => { const ps = space.words.filter((w) => w.cluster === c.id).map((w) => w.at), at = [0, 1, 2].map((k) => ps.reduce((s, p) => s + p[k], 0) / ps.length) as V3; at[1] += 1.5; return { c, at }; }), [space]);
  // Комірка IVF на карті: куля навколо фрагментів, які індекс до неї відніс
  const cellsAt = useMemo(() => r.index.centroids.map((_, j) => {
    const ps = pos.filter((_, i) => r.index.assign[i] === j);
    if (!ps.length) return { at: [0, 0, 0] as V3, r: 0 };
    const c = [0, 1, 2].map((k) => ps.reduce((s, p) => s + p[k], 0) / ps.length) as V3;
    return { at: c, r: Math.min(4.5, 0.9 + ps.reduce((s, p) => s + Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]), 0) / ps.length) };
  }), [r.index, pos]);
  const best = r.found.hits[0], bestAt = best && pos[r.chunks.indexOf(best.chunk)];
  return (
    <>
      <Orb r={SPACE_R * 1.12} color={C.data} opacity={0.16} power={3.4} base={0} inside />
      <Fade show={reach >= 3} max={searching ? 0.75 : 1}>
        <Dots dots={words} onHover={setHw} onPick={(i) => { if (!journey) { set({ query: space.words[i].text }); useApp.getState().setStep('rag', 10); } }} />
        {centers.map(({ c, at }) => <Label key={c.id} position={at} size={0.44} color={c.color} opacity={0.85}>{c.name}</Label>)}
      </Fade>
      {hw !== null && space.words[hw] && <Label position={[space.words[hw].at[0], space.words[hw].at[1] + 0.6, space.words[hw].at[2]]} size={0.55} color="#ffffff">{space.words[hw].text}</Label>}
      <Fade show={reach >= 2}><Dots box dots={chunks} onHover={setHc} onPick={() => useApp.getState().openTerm('chunking')} /></Fade>
      {hc !== null && r.chunks[hc] && <Label position={[pos[hc][0], pos[hc][1] + 0.9, pos[hc][2]]} size={0.48} maxWidth={12} color="#ffffff">{`${r.chunks[hc].title}: ${r.chunks[hc].text.slice(0, 70)}…`}</Label>}
      <Fade show={reach >= 4}>{cellsAt.map(({ at: p, r: R }, j) => { const on = !probing || r.found.probed.includes(j); return R > 0 && <group key={`${j}-${R.toFixed(2)}`} position={p}><Orb r={R} color={CELL_COLORS[j % CELL_COLORS.length]} opacity={on ? 0.45 : 0.1} power={3} /></group>; })}</Fade>
      <Fade show={searching && r.known}>
        <Glide to={q}><Orb r={0.62} color="#ffffff" base={0.8} /><Label position={[0, 1.15, 0]} size={0.6} maxWidth={14} color="#ffffff">{query.length > 60 ? `${query.slice(0, 60)}…` : query}</Label></Glide>
        {near.slice(0, 5).map(({ w }) => <Wire key={w.text} points={[q, w.at]} color={w.color} opacity={0.35} />)}
      </Fade>
      <Fade show={reach >= 6 && r.known}>{best && bestAt && <AngleDial cos={best.score} />}</Fade>
      <Fade show={probing && r.known}>{r.found.hits.map((h, i) => { const p = pos[r.chunks.indexOf(h.chunk)]; return <group key={h.chunk.id}><Link points={arc(q, p, [0, 0.8, 0.8])} color={i ? C.data : C.learn} count={3} opacity={0.4 + h.score * 0.5} width={1 + h.score * 2} /><Label position={[p[0], p[1] - 0.8, p[2]]} size={0.42} color={i ? C.soft : C.learn}>{`${i + 1}. ${h.score.toFixed(2)}`}</Label></group>; })}</Fade>
      {!r.known && searching && <Label position={[0, SPACE_R + 1, 0]} size={0.6} color={C.err}>{tr('модель не знає жодного слова запиту')}</Label>}
    </>
  );
}

/** Справжній кут між вектором запиту й найближчим фрагментом у площині, яку вони утворюють. */
function AngleDial({ cos }: { cos: number }) {
  const a = Math.acos(Math.max(-1, Math.min(1, cos))), R = 3.4, ray = (t: number, k = R): V3 => [Math.cos(t) * k, Math.sin(t) * k, 0];
  return (
    <group position={[-2.6, -SPACE_R - 5.2, 0]}>
      <Pick term="cosine"><Label position={[-1.2, 1.6, 0]} anchor="right" size={0.6} color={C.warn}>{`cos = ${cos.toFixed(2)}`}</Label><Label position={[-1.2, 0.8, 0]} anchor="right" size={0.42} color={C.dim}>{tr`кут ${(a * 57.2958).toFixed(0)}° у 32-вимірному просторі`}</Label></Pick>
      <Wire points={[[0, 0, 0], ray(0)]} color={C.learn} width={2.6} opacity={0.95} /><Wire points={[[0, 0, 0], ray(a)]} color="#ffffff" width={2.6} opacity={0.95} />
      <Wire points={Array.from({ length: 13 }, (_, i) => ray((a * i) / 12, 1.7))} color={C.warn} width={2} opacity={0.9} />
      <Label position={[R + 0.3, 0, 0]} anchor="left" size={0.42} color={C.learn}>{tr('фрагмент')}</Label><Label position={[Math.cos(a) * R + 0.3, Math.sin(a) * R + 0.35, 0]} anchor="left" size={0.42}>{tr('запит')}</Label>
    </group>
  );
}

const ROW = 1.72;
function Library({ v }: { v: RagView }) {
  const { r, reach } = v, hit = new Set(reach >= 7 ? r.found.hits.map((h) => h.chunk.id) : []), split = reach >= 1;
  return (
    <group position={[DOCS_X, 0, 0]}>
      <Pick term="chunking"><Label position={[0, 11.4, 0]} size={0.8}>{split ? tr('Документи → фрагменти') : tr('Документи')}</Label></Pick>
      <Label position={[0, 10.7, 0]} size={0.4} color={C.dim}>{split ? tr`${DOCS.length} документів, ${r.chunks.length} фрагментів` : tr`${DOCS.length} документів бази знань`}</Label>
      {DOCS.map((d, i) => {
        const mine = r.chunks.map((c, k) => ({ c, k })).filter(({ c }) => c.docId === d.id), y = ((DOCS.length - 1) / 2 - i) * ROW, W = 9, gap = split ? 0.18 : 0, w = (W - gap * (mine.length - 1)) / mine.length;
        return (
          <group key={d.id} position={[0, y, 0]}>
            <Label position={[-W / 2, 0.62, 0]} anchor="left" size={0.42} color={mine.some(({ c }) => hit.has(c.id)) ? C.learn : C.soft}>{d.title}</Label>
            {mine.map(({ c, k }, j) => <group key={c.id} position={[-W / 2 + w / 2 + j * (w + gap), -0.05, 0]}><Slab size={[Math.max(0.2, w), 0.62, 0.4]} color={reach >= 4 ? CELL_COLORS[r.index.assign[k] % CELL_COLORS.length] : C.data} active={hit.has(c.id)} dim={reach >= 7 && !hit.has(c.id)} /></group>)}
          </group>
        );
      })}
      <Link points={[[5, 0, 0], [9, 1.5, 0], [DOCS_X * -1 - SPACE_R * 1.2, 0, 0]]} color={C.data} active={reach >= 2} count={6} size={0.45} />
      <Pick term="embedding-model" position={[9.2, 1.2, 0]}>{(h) => <><Slab size={[3.2, 2.2, 1]} color={C.attn} active={h || reach === 2} /><Label position={[0, 0.3, 0.6]} size={0.42} billboard={false}>Embedding</Label><Label position={[0, -0.35, 0.6]} size={0.36} color={C.soft} billboard={false}>{tr('32 числа')}</Label></>}</Pick>
    </group>
  );
}

function Output({ v }: { v: RagView }) {
  const { r, reach, query } = v, rr = reach >= 8, list = rr ? r.final : [...r.final].sort((a, b) => b.score - a.score), max = Math.max(0.01, ...r.final.map((h) => (rr ? h.rerank : h.score)));
  return (
    <group position={[OUT_X, 0, 0]}>
      <Fade show={reach >= 7}>
        <Station at={[0, 7.2, 0]} size={[12, 6.6]} title={rr ? 'Reranking' : tr('Кандидати')} sub={rr ? tr('порядок після точнішої оцінки') : tr('порядок за косинусом')} term={rr ? 'reranking' : 'retrieval'} color={C.warn} active={reach === 8}>
          <HBars position={[-5, -0.45, 0]} w={7.6} h={0.9} pitch={2} fs={0.46} bars={list.map((h) => ({ label: '', value: (rr ? h.rerank : h.score) / max, text: (rr ? h.rerank : h.score).toFixed(2), color: r.relevant ? C.warn : C.err }))} />
          {list.map((h, i) => <Label key={h.chunk.id} position={[-5, 2.2 - i * 2, 0.2]} anchor="left" size={0.4} color={C.soft} billboard={false}>{`${i + 1}. ${h.chunk.title}${rr && h.before !== i ? tr`, був ${h.before + 1}-м` : ''}`}</Label>)}
        </Station>
        <Link points={[[-OUT_X + SPACE_R * 1.15, 3, 0], [-10, 7, 0], [-7.4, 7.2, 0]]} color={C.warn} count={4} />
      </Fade>
      <Fade show={reach >= 9}>
        <Station at={[0, -0.6, 0]} size={[12, 6]} title={tr("Промпт")} sub={tr("інструкція + фрагменти + запитання")} term="augmentation" color={C.data} active={reach === 9}>
          <Slab size={[11.4, 5.4, 0.4]} color={C.data} />
          <Label position={[-5.2, 2.2, 0.3]} anchor="left" size={0.38} color={C.warn} billboard={false}>{tr('Відповідай лише за документами')}</Label>
          {r.relevant ? r.final.map((h, i) => <Label key={h.chunk.id} position={[-5.2, 1.4 - i * 1.02, 0.3]} anchor="left" anchorY="middle" size={0.33} maxWidth={10.4} color={C.soft} billboard={false}>{`[${i + 1}] ${h.chunk.text.slice(0, 92)}…`}</Label>) : <Label position={[-5.2, 0.4, 0.3]} anchor="left" size={0.4} maxWidth={10} color={C.err} billboard={false}>{tr`Усі фрагменти нижчі за поріг ${RELEVANCE_THRESHOLD}. Нічого не додаємо.`}</Label>}
          <Label position={[-5.2, -2.1, 0.3]} anchor="left" size={0.38} maxWidth={10.4} billboard={false}>{tr`Запитання: ${query.slice(0, 60)}`}</Label>
        </Station>
        <Link points={[[0, 4.4, 0], [0, 3.9, 0]]} color={C.data} count={2} />
      </Fade>
      <Fade show={reach >= 10}>
        <Station at={[0, -8.6, 0]} size={[12, 5]} title={tr("Відповідь")} sub={tr("з посиланням на джерело")} term="rag-generation" color={C.learn} active={reach === 10}>
          <Slab size={[11.4, 4.4, 0.4]} color={C.learn} />
          <Label position={[0, 0, 0.3]} size={0.4} maxWidth={10.6} billboard={false}>{r.answer.length ? r.answer.map((a) => `${a.text} [${a.source}]`).join(' ') : tr('У базі знань немає відповіді на це запитання.')}</Label>
        </Station>
        <Link points={[[0, -3.7, 0], [0, -5, 0]]} color={C.learn} count={2} />
      </Fade>
    </group>
  );
}

export function RagWorld() {
  const v = useRagView();
  useEffect(() => () => { document.body.style.cursor = ''; }, []);
  return v && <><Library v={v} /><Space v={v} /><Output v={v} /></>;
}
