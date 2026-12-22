import { tr } from '../../i18n/index.ts';
import { useFrame } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type Group, type Mesh, type MeshBasicMaterial, type PerspectiveCamera, Vector3 } from 'three';
import { useApp } from '../../store/app';
import { fly, FOV_3D, rig, type V3 } from '../../three/camera';
import { anim, smooth } from '../../three/clock';
import { arc, FadeCtx, Flow, Label, Orb, Pick, useFade, Wire } from '../../three/kit';
import { C, type Tone } from '../../three/palette';
import { STEPS } from '../steps';
import { CustomLevel } from './custom';
import { GlyphMesh } from './glyphs';
import { climbPose, diveInto, ENTER, enterPose, EXIT, levelHome, pending, portalNode } from './nav';
import { DIVE, type EdgeKind, LEVEL_BY_ID, LEVEL_R, type Level, type LevelNode } from './levels';
import { useAtlasUi } from './ui';

const toneColor = (t: Tone) => C[t];
export const EDGE_STYLE: Record<EdgeKind, { color: string; label: string }> = {
  contains: { color: '#c9d2ff', label: tr('містить / є різновидом') },
  uses: { color: C.data, label: tr('використовує') },
  overlaps: { color: C.attn, label: tr('перетинається') },
  flow: { color: C.learn, label: tr('потік даних') },
};

/** Кільце-портал: у цей вузол можна зануритись. */
function PortalRing({ r, color, active }: { r: number; color: string; active: boolean }) {
  const g = useRef<Group>(null), m = useRef<Mesh>(null);
  const fade = useFade();
  useFrame(() => {
    if (g.current) { g.current.rotation.z += anim.dt * (active ? 0.9 : 0.25); g.current.rotation.x = 1.15 + Math.sin(anim.t * 0.4) * 0.12; }
    if (m.current) (m.current.material as MeshBasicMaterial).opacity = (active ? 0.95 : 0.4) * fade.value;
  });
  return <group ref={g}><mesh ref={m} raycast={() => null}><torusGeometry args={[r * 1.28, r * 0.022, 8, 64, Math.PI * 1.7]} /><meshBasicMaterial color={color} transparent toneMapped={false} /></mesh></group>;
}

function NodeView({ node, selected, onPick, interactive, preview }: { node: LevelNode; selected: boolean; onPick: () => void; interactive: boolean; preview?: { value: number } }) {
  const color = toneColor(node.tone);
  const parent = useFade();
  const body = useRef({ value: 1 }).current;
  // Коли всередині проступає дочірній рівень, піктограма розчиняється
  useFrame(() => { body.value = parent.value * (1 - (preview?.value ?? 0)); });
  return (
    <group position={node.pos}>
      <FadeCtx.Provider value={body}>
        <Pick onPick={interactive ? onPick : () => {}}>
          {(hover) => (
            <group>
              <Orb r={node.r} color={color} opacity={selected ? 1.3 : hover ? 1.1 : 0.7} power={2.4} base={selected || hover ? 0.14 : 0.07} />
              <group scale={node.r * 0.72}><GlyphMesh kind={node.glyph ?? 'orb'} color={color} /></group>
              {node.child && <PortalRing r={node.r} color={color} active={hover || selected} />}
              <Label position={[0, -node.r * 1.22 - 0.34, 0]} size={Math.min(0.62, 0.3 + node.r * 0.16)} color={hover || selected ? '#ffffff' : C.ink}>{node.label}</Label>
              {node.sub && <Label position={[0, -node.r * 1.22 - 0.98, 0]} size={0.37} color={C.soft} opacity={0.85} maxWidth={7} anchorY="middle">{node.sub}</Label>}
            </group>
          )}
        </Pick>
      </FadeCtx.Provider>
    </group>
  );
}

function Edges({ level }: { level: Level }) {
  const hidden = useAtlasUi((s) => s.hidden), focus = useApp((s) => s.explore.selected);
  const byId = useMemo(() => Object.fromEntries(level.nodes.map((n) => [n.id, n])), [level]);
  const lines = useMemo(() => level.edges.map((e) => {
    const a = byId[e.from], b = byId[e.to];
    const pa = new Vector3(...a.pos), pb = new Vector3(...b.pos), dir = pb.clone().sub(pa).normalize();
    const from = pa.addScaledVector(dir, a.r * 1.15).toArray() as V3, to = pb.addScaledVector(dir, -b.r * 1.15).toArray() as V3;
    return { e, pts: arc(from, to, e.bend ?? [0, 0, 0.8]), a, b };
  }), [level, byId]);
  return (
    <>
      {lines.map(({ e, pts, a, b }, i) => {
        if (hidden.includes(e.kind)) return null;
        const { color } = EDGE_STYLE[e.kind], near = !focus || a.term === focus || b.term === focus, mid = pts[Math.floor(pts.length / 2)];
        return (
          <group key={i}>
            <Wire points={pts} color={color} opacity={near ? 0.42 : 0.08} dashed={e.kind === 'overlaps'} width={e.kind === 'contains' ? 1.6 : 1.1} />
            {e.kind !== 'contains' && <Flow points={pts} color={color} count={e.kind === 'flow' ? 5 : 3} speed={0.22} size={0.3} opacity={near ? 0.95 : 0.12} />}
            {e.label && <Label position={[mid[0], mid[1] + 0.38, mid[2]]} size={0.32} color={C.soft} opacity={near ? 0.9 : 0.15}>{e.label}</Label>}
          </group>
        );
      })}
    </>
  );
}

const LevelView = memo(function LevelView({ level, interactive, previews }: { level: Level; interactive: boolean; previews?: Record<string, { value: number }> }) {
  const selected = useApp((s) => s.explore.selected), focus = useAtlasUi((s) => s.focus), setFocus = useAtlasUi((s) => s.setFocus), select = useApp((s) => s.select);
  return (
    <>
      {level.nodes.map((node) => node.shell && (
        <group key={`s${node.id}`} position={node.shell.at}><Orb r={node.shell.r} color={toneColor(node.tone)} opacity={0.34} power={3.4} base={0.015} detail={64} inside /></group>
      ))}
      <Edges level={level} />
      {level.custom && <CustomLevel kind={level.custom} />}
      {level.nodes.map((node) => (
        <NodeView key={node.id} node={node} interactive={interactive} preview={previews?.[node.id]} selected={interactive && !!selected && (focus ? focus === node.id : node.term === selected)}
          onPick={() => { setFocus(node.id); if (node.term) select(node.term); focusNode(node); }} />
      ))}
    </>
  );
});

function focusNode(node: LevelNode) {
  const d = node.r * (node.child ? 6.4 : 7.5) + 1.5, [x, y, z] = node.pos;
  fly({ target: node.pos, pos: [x + d * 0.22, y + d * 0.16, z + d] });
}

/** Нескінченне занурення: поточний рівень завжди має масштаб 1, а сусідні з’являються за відстанню камери. */
export function AtlasWorld() {
  const path = useApp((s) => s.explore.path), selected = useApp((s) => s.explore.selected), step = useApp((s) => s.explore.steps.atlas ?? 0);
  const level = LEVEL_BY_ID[path[path.length - 1]];
  const rest = useRef({ value: 1 }).current;
  const previews = useMemo(() => Object.fromEntries(level.nodes.filter((n) => n.child).map((n) => [n.id, { value: 0 }])), [level]);
  const [near, setNear] = useState<string | null>(null);
  const busy = useRef(false);
  const mounted = useRef(false);

  // Зміна рівня: або безшовне перекорінення під час польоту, або прямий перехід із breadcrumbs
  useLayoutEffect(() => {
    busy.current = false;
    rest.value = 1;
    setNear(null);
    if (pending.pose) {
      const p = pending.pose;
      pending.pose = null;
      const wasFlat = rig.flat;
      rig.flat = false; // поза вже в «сирих» координатах камери
      fly(p, false);
      rig.flat = wasFlat;
      fly(levelHome(level.id));
    } else if (mounted.current) {
      const { selected: sel } = useApp.getState().explore, node = sel && level.nodes.find((n) => n.term === sel && n.id !== level.id);
      // Старт трохи далі від домашнього ракурсу, але ближче за EXIT, інакше рівень одразу згорнеться
      const start = levelHome(level.id).pos.map((v) => v * 1.25) as V3, limit = (LEVEL_R * EXIT * 0.94) / Math.hypot(...start);
      fly({ target: [0, 0, 0], pos: level.id === 'ai' ? start : start.map((v) => v * Math.min(1, limit)) as V3 }, false);
      if (node) focusNode(node); else fly(levelHome(level.id));
    }
    mounted.current = true;
    // Ручне занурення маршрутом синхронізує програвач
    const { explore, setStep } = useApp.getState();
    if (explore.path.every((id, i) => DIVE[i] === id) && (explore.steps.atlas ?? 0) !== explore.path.length - 1) setStep('atlas', explore.path.length - 1);
  }, [level, rest]);

  // Колесо миші тягне до вузла, на який вказує курсор
  useEffect(() => {
    const p = new Vector3();
    rig.magnet = (ray) => {
      let best: LevelNode | null = null, min = 2.6;
      for (const n of level.nodes) { const d = ray.distanceToPoint(p.set(...n.pos)) / n.r; if (d < min) { min = d; best = n; } }
      return best?.pos ?? null;
    };
    return () => { rig.magnet = null; };
  }, [level]);

  // Вибір терміна з панелі чи пошуку на тому самому рівні
  useEffect(() => {
    if (!selected) { useAtlasUi.getState().setFocus(null); return; }
    const { focus, setFocus } = useAtlasUi.getState();
    const current = level.nodes.find((n) => n.id === focus);
    if (current?.term === selected) return;
    const node = level.nodes.find((n) => n.term === selected);
    if (node) { setFocus(node.id); focusNode(node); }
  }, [selected, level]);

  // Крок екскурсії веде маршрутом AI → … → MatMul
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    const target = STEPS.atlas[step]?.path;
    const { explore, setPath, select } = useApp.getState();
    if (!target || target.join() === explore.path.join()) return;
    select(null);
    const node = target.length === explore.path.length + 1 && target.slice(0, -1).join() === explore.path.join() ? portalNode(explore.path[explore.path.length - 1], target[target.length - 1]) : undefined;
    if (node) diveInto(node); else setPath(target);
  }, [step]);

  const cam = useRef(new Vector3()).current, at = useRef(new Vector3()).current;
  useFrame(({ camera }) => {
    const c = rig.controls;
    if (!c || busy.current) return;
    // Відстань, приведена до 3D-масштабу, щоб пороги однаково працювали у 2D
    const k = Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360) / Math.tan((FOV_3D * Math.PI) / 360);
    cam.copy(camera.position);
    let best: LevelNode | null = null, bestRho = Infinity;
    for (const n of level.nodes) {
      if (!n.child) continue;
      const rho = (cam.distanceTo(at.set(...n.pos)) * k) / n.r;
      previews[n.id].value = smooth(9, 3.6, rho);
      if (rho < bestRho) { bestRho = rho; best = n; }
    }
    rest.value = smooth(3.4, 7.5, bestRho);
    const show = best && bestRho < 9 ? best.id : null;
    if (show !== near) setNear(show);

    const { explore, setPath, select } = useApp.getState();
    const raw = { pos: c.getPosition(cam, false).toArray() as V3, target: c.getTarget(at, false).toArray() as V3 };
    if (best && bestRho < ENTER) {
      busy.current = true;
      pending.pose = enterPose(best, raw);
      if (explore.selected) select(null);
      setPath([...explore.path, best.child!]);
    } else if (path.length > 1 && (camera.position.length() * k) / LEVEL_R > EXIT) {
      const up = portalNode(path[path.length - 2], path[path.length - 1]);
      if (!up) return;
      busy.current = true;
      pending.pose = climbPose(up, raw);
      if (explore.selected) select(null);
      setPath(path.slice(0, -1));
    }
  });

  const portal = near ? level.nodes.find((n) => n.id === near) : null;
  return (
    <>
      <FadeCtx.Provider value={rest}><LevelView level={level} interactive previews={previews} /></FadeCtx.Provider>
      {portal?.child && (
        <group position={portal.pos} scale={portal.r / LEVEL_R}>
          <FadeCtx.Provider value={previews[portal.id]}><LevelView level={LEVEL_BY_ID[portal.child]} interactive={false} /></FadeCtx.Provider>
        </group>
      )}
    </>
  );
}
