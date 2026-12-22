import { tr } from '../../i18n/index.ts';
import { useMemo } from 'react';
import { useJourney } from '../../journey/store';
import { useApp } from '../../store/app';
import type { V3 } from '../../three/camera';
import { arc, Fade, Frame3D, Glide, Label, Link, Orb, Pick, Slab, Spin } from '../../three/kit';
import { C } from '../../three/palette';
import { GlyphMesh } from '../atlas/glyphs';
import { AGENT_BY_ID, AGENT_EDGES, AGENT_NODES } from './layout';
import { PLAN, projectAt } from './scenario';
import { useBeat } from './store';

const key = (a: string, b: string) => [a, b].sort().join('|');
/** Дуга від краю однієї сфери до краю іншої */
function edge(a: string, b: string): V3[] {
  const A = AGENT_BY_ID[a], B = AGENT_BY_ID[b], d = Math.hypot(B.pos[0] - A.pos[0], B.pos[1] - A.pos[1]) || 1;
  const at = (n: typeof A, s: number): V3 => [n.pos[0] + ((B.pos[0] - A.pos[0]) / d) * n.r * s, n.pos[1] + ((B.pos[1] - A.pos[1]) / d) * n.r * s, 0];
  return arc(at(A, 1.15), at(B, -1.15), [0, 0, d * 0.09]);
}

export function AgentsWorld() {
  const { beats, i, beat, blocked } = useBeat(), journey = useApp((s) => s.mode === 'journey'), selected = useApp((s) => s.explore.selected), prompt = useJourney((s) => s.frames.length) > 0;
  // У Journey запит проходить лише вхідний відрізок системи
  const path = journey && prompt ? ['user', 'guard', 'orch'] : beat.path, on = new Set(path);
  const hops = new Map(path.slice(1).map((b, k) => [key(path[k], b), [path[k], b] as [string, string]]));
  const edges = useMemo(() => { const known = new Set(AGENT_EDGES.map(([a, b]) => key(a, b))); return [...AGENT_EDGES, ...[...hops.values()].filter(([a, b]) => !known.has(key(a, b)))]; }, [path.join()]); // eslint-disable-line
  const { files, log, plan } = projectAt(beats, i), lines = log.slice(log.findLastIndex((l) => l.startsWith('$'))).filter(Boolean).slice(-6), failed = lines.some((l) => l.includes('ERROR'));
  const end = AGENT_BY_ID[path[path.length - 1]];
  return (
    <>
      {edges.map(([a, b]) => { const h = hops.get(key(a, b)), pts = edge(...(h ?? [a, b])); return <Link key={`${key(a, b)}-${h?.join()}`} points={pts} color={h ? C.data : C.dim} active={!!h} opacity={h ? 0.85 : 0.5} width={h ? 2.4 : 1} count={5} speed={0.45} size={0.5} />; })}
      {AGENT_NODES.map((n) => {
        const hot = on.has(n.id) || selected === n.term, color = C[n.tone];
        return (
          <group key={n.id} position={n.pos}>
            <Pick term={n.term}>{(h) => (
              <>
                <Orb r={n.r} color={color} opacity={hot ? 1.5 : h ? 1.2 : 0.45} base={hot ? 0.14 : 0.04} />
                <Fade show max={hot || h ? 1 : 0.4}><group scale={n.r * 0.62}><GlyphMesh kind={n.glyph} color={color} /></group></Fade>
                <Label position={[0, -n.r - 0.6, 0]} size={0.66} color={hot || h ? '#ffffff' : C.soft}>{n.label}</Label>
                <Label position={[0, -n.r - 1.3, 0]} size={0.38} color={C.dim}>{n.sub}</Label>
              </>
            )}</Pick>
          </group>
        );
      })}
      {/* Те, що саме передають на цьому кроці */}
      {!journey && <Glide key={i} from={AGENT_BY_ID[path[0]].pos} to={[end.pos[0], end.pos[1] + end.r + 1.1, 1]} lambda={2.2}><Slab size={[Math.max(3, beat.payload.length * 0.36 + 1), 1.1, 0.3]} color={blocked ? C.warn : C.data} active /><Label mono position={[0, 0, 0.3]} size={0.5}>{beat.payload}</Label></Glide>}

      <Fade show={!journey && plan >= 0}>
        <group position={[-26, 15.6, 0]}><Label position={[-3.6, 0.9, 0]} anchor="left" size={0.56} color={C.attn}>{tr('План')}</Label>{PLAN.map((t, k) => <Label key={k} position={[-3.6, 0.1 - k * 0.74, 0]} anchor="left" size={0.4} color={k < plan ? C.learn : k === plan ? '#ffffff' : C.dim}>{`${k < plan ? '✓' : k === plan ? '›' : '·'}  ${t.split(':')[0]}`}</Label>)}</group>
      </Fade>
      <Fade show={!journey && files.length > 0}>
        <group position={[21, 21, 0]}>{files.map((f, k) => <Glide key={f.path} from={[-3, -4, 0]} to={[1 + Math.floor(k / 4) * 7.6, -0.3 - (k % 4) * 1.15, 0]}><Slab size={[7.2, 0.95, 0.25]} color={f.at === i ? (f.edited ? C.warn : C.learn) : C.data} active={f.at === i} opacity={0.8} /><Label mono position={[-3.3, 0, 0.2]} anchor="left" size={0.4} billboard={false}>{f.path.split('/').pop()!}</Label></Glide>)}</group>
      </Fade>
      <Fade show={!journey && lines.length > 0}>
        <group position={[31.5, 6.6, 0]}><Slab size={[17, 5.6, 0.3]} color={failed ? C.err : C.learn} opacity={0.85} /><Frame3D size={[17, 5.6, 0.4]} color={failed ? C.err : C.learn} opacity={0.6} />{lines.map((l, k) => <Label key={`${i}-${k}`} mono position={[-8, 2.05 - k * 0.82, 0.3]} anchor="left" size={0.36} color={l.includes('ERROR') || l.includes('Caused') ? C.err : l.startsWith('[INFO]') ? C.learn : C.soft} billboard={false}>{l.slice(0, 68)}</Label>)}</group>
      </Fade>
      {!journey && beat.tokens > 0 && <group position={[-6, 18.4, 0]}><Label position={[0, 0.5, 0]} size={0.44} color={C.data}>{tr`контекст ≈ ${(beat.tokens / 1000).toFixed(1)} тис. токенів`}</Label></group>}
      <group position={AGENT_BY_ID.orch.pos}><Spin axis="z" speed={0.5}><Link points={Array.from({ length: 33 }, (_, k): V3 => [Math.cos((k / 38) * 6.2832) * 3.3, Math.sin((k / 38) * 6.2832) * 3.3, 0])} color={C.attn} count={4} opacity={0.4} /></Spin></group>
    </>
  );
}
