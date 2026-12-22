/** Ландшафт loss для двох ваг і перегони трьох оптимізаторів. */
import { tr } from '../../i18n/index.ts';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BufferAttribute, Color, type Group, PlaneGeometry } from 'three';
import { descend, LAND_R, landscape, type OptName, type PathPoint } from '../../engine/optim';
import type { V3 } from '../../three/camera';
import { anim, damp } from '../../three/clock';
import { Label, Orb, Wire } from '../../three/kit';
import { C } from '../../three/palette';
import { RACE_STEPS, useTraining } from './store';

export const OPT: Record<OptName, { title: string; color: string }> = { sgd: { title: 'SGD', color: C.warn }, momentum: { title: 'Momentum', color: C.data }, adamw: { title: 'AdamW', color: C.learn } };
const K = 3.4, N = 90;
const H = (l: number) => Math.log1p(l * 1.6) * 2.6 - 3;
const at = (p: PathPoint, lift = 0.25): V3 => [p.x * K, H(p.loss) + lift, -p.y * K];

/** Лінії рівня (marching squares): завдяки їм рельєф читається і в 2D згори. */
function contours(levels: number[]): V3[] {
  const n = 80, d = (2 * LAND_R) / n, out: V3[] = [];
  const h = Array.from({ length: n + 1 }, (_, r) => Array.from({ length: n + 1 }, (_, c) => H(landscape(c * d - LAND_R, r * d - LAND_R))));
  for (const L of levels) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const q = [[c, r], [c + 1, r], [c + 1, r + 1], [c, r + 1]], cut: V3[] = [];
    q.forEach(([x, y], i) => {
      const [x2, y2] = q[(i + 1) % 4], a = h[y][x] - L, b = h[y2][x2] - L;
      if (a < 0 !== b < 0) { const t = a / (a - b); cut.push([((x + (x2 - x) * t) * d - LAND_R) * K, L + 0.03, -((y + (y2 - y) * t) * d - LAND_R) * K]); }
    });
    for (let i = 0; i + 1 < cut.length; i += 2) out.push(cut[i], cut[i + 1]);
  }
  return out;
}
const LINES = contours(Array.from({ length: 13 }, (_, i) => -2.9 + i * 0.45));

export function LandscapeWorld() {
  const { start, lr, shown, set } = useTraining();
  const geo = useMemo(() => {
    const g = new PlaneGeometry(2 * LAND_R * K, 2 * LAND_R * K, N, N).rotateX(-Math.PI / 2), pos = g.attributes.position, c = new Float32Array(pos.count * 3);
    const low = new Color('#17306b'), mid = new Color('#5b3fd0'), hi = new Color('#ff7fa8'), q = new Color();
    for (let i = 0; i < pos.count; i++) {
      const l = landscape(pos.getX(i) / K, -pos.getZ(i) / K), h = H(l), t = Math.min(1, (h + 3) / 6.4);
      pos.setY(i, h);
      if (t < 0.5) q.copy(low).lerp(mid, t * 2); else q.copy(mid).lerp(hi, t * 2 - 1);
      q.multiplyScalar(0.6).toArray(c, i * 3);
    }
    g.setAttribute('color', new BufferAttribute(c, 3));
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const runs = useMemo(() => shown.map((id) => ({ id, ...descend(id, start, lr, RACE_STEPS) })), [shown, start, lr]);
  const acc = useRef(0);
  useFrame(() => {
    const s = useTraining.getState();
    if (!s.racing) return;
    acc.current += anim.dt * 16;
    const k = Math.floor(acc.current);
    if (!k) return;
    acc.current -= k;
    const next = Math.min(RACE_STEPS, s.at + k);
    set({ at: next, racing: next < RACE_STEPS });
  });
  return (
    <group position={[0, 0.5, 0]}>
      {/* Після рельєфу глибину очищаємо: траєкторії видно й за гребенем */}
      <mesh geometry={geo} renderOrder={-2} onAfterRender={(gl) => gl.clearDepth()} onClick={(e) => { if (e.delta > 4) return; e.stopPropagation(); set({ start: [e.point.x / K, -e.point.z / K], at: 0, racing: true }); }}><meshBasicMaterial vertexColors toneMapped={false} side={2} transparent opacity={0.94} /></mesh>
      <Wire points={LINES} segments color="#ffffff" opacity={0.22} width={1} />
      {runs.map((r) => <Racer key={r.id} id={r.id} path={r.path} diverged={r.diverged} />)}
      <group position={at({ x: start[0], y: start[1], loss: landscape(...start) })}><Orb r={0.3} color="#ffffff" /><Label position={[0, 0.9, 0]} size={0.46}>{tr('старт')}</Label></group>
      <Label position={[0, H(0) - 0.2, 2]} size={0.42} color={C.learn}>{tr('глобальний мінімум')}</Label>
      {[-1, 1].map((s) => <Label key={s} position={[s * 2.36 * K, H(landscape(s * 2.36, 0.5 * Math.sin(1.1 * s * 2.36))) - 0.2, -0.5 * Math.sin(1.1 * s * 2.36) * K + 2]} size={0.42} color={C.soft}>{tr('локальний мінімум')}</Label>)}
      <Label position={[0, H(1.6), LAND_R * K + 1]} size={0.5} color={C.soft}>{tr('вага w₁ →')}</Label>
      <Label position={[-LAND_R * K - 1.6, H(1.6), 0]} size={0.5} color={C.soft}>{tr('вага w₂')}</Label>
    </group>
  );
}

function Racer({ id, path, diverged }: { id: OptName; path: PathPoint[]; diverged: boolean }) {
  const step = useTraining((s) => s.at), i = Math.min(step, path.length - 1), ref = useRef<Group>(null), { color, title } = OPT[id];
  const target = at(path[i], 0.35);
  useFrame((_, dt) => { const g = ref.current, d = Math.min(dt, 0.05); if (g) g.position.set(damp(g.position.x, target[0], 14, d), damp(g.position.y, target[1], 14, d), damp(g.position.z, target[2], 14, d)); });
  const pts = useMemo(() => path.slice(0, i + 1).map((p) => at(p, 0.14)), [path, i]);
  return (
    <>
      {pts.length > 1 && <Wire points={pts} color={color} width={3} opacity={0.95} />}
      <group ref={ref} position={target}><Orb r={0.42} color={color} base={0.7} /><Label position={[0, 0.85, 0]} size={0.46} color={color}>{diverged && i === path.length - 1 ? tr`${title}: розбігся` : title}</Label></group>
    </>
  );
}
