/** Лабораторія у 3D: дані → нейрони з картами активацій → поверхня рішень. Усе читається зі справжньої мережі. */
import { tr } from '../../i18n/index.ts';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BufferAttribute, Color, DataTexture, InstancedMesh, LinearFilter, type Mesh, type MeshBasicMaterial, Object3D, PlaneGeometry, RGBAFormat, SRGBColorSpace, UnsignedByteType, Vector3 } from 'three';
import { useApp } from '../../store/app';
import type { V3 } from '../../three/camera';
import { anim, damp } from '../../three/clock';
import { Frame3D, Label, Swarm, useFade } from '../../three/kit';
import { C, diverging } from '../../three/palette';
import { GRID, useLab } from './lab';

const col = new Color(), o = new Object3D(), up = new Vector3(1, 0, 0), dir = new Vector3();
const WARM = new Color('#ffc857'), COOL = new Color('#5cd6ff'), DARK = new Color('#0c1024');
/** Клас 0 — бурштиновий, клас 1 — блакитний */
const classColor = (p: number, out: Color) => out.copy(DARK).lerp(p < 0.5 ? WARM : COOL, Math.min(1, Math.abs(p - 0.5) * 1.7));

const NET_X0 = -8.5, NET_X1 = 5.5, TILE = 1.5;
export function nodePos(sizes: number[], l: number, i: number): V3 {
  const n = sizes[l], gap = Math.min(2.6, 17 / n);
  return [NET_X0 + ((NET_X1 - NET_X0) * l) / (sizes.length - 1), ((n - 1) / 2 - i) * gap, 0];
}

/** Плитка нейрона: де на площині входів він активний. */
function NeuronTile({ l, i, size, at }: { l: number; i: number; size: number; at: V3 }) {
  const mesh = useRef<Mesh>(null), fade = useFade(), seen = useRef(-1);
  const tex = useMemo(() => { const t = new DataTexture(new Uint8Array(GRID * GRID * 4), GRID, GRID, RGBAFormat, UnsignedByteType); t.magFilter = t.minFilter = LinearFilter; t.colorSpace = SRGBColorSpace; return t; }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(() => {
    const s = useLab.getState(), map = s.maps[l]?.[i];
    if (mesh.current) (mesh.current.material as MeshBasicMaterial).opacity = fade.value;
    if (!map || seen.current === s.version) return;
    seen.current = s.version;
    let mx = 1e-6;
    for (const v of map) mx = Math.max(mx, Math.abs(v));
    const px = tex.image.data as Uint8Array;
    for (let k = 0; k < map.length; k++) { diverging(map[k] / mx, col).convertLinearToSRGB(); px[k * 4] = col.r * 255; px[k * 4 + 1] = col.g * 255; px[k * 4 + 2] = col.b * 255; px[k * 4 + 3] = 255; }
    tex.needsUpdate = true;
  });
  return <group position={at}><mesh ref={mesh} raycast={() => null}><planeGeometry args={[size, size]} /><meshBasicMaterial map={tex} transparent toneMapped={false} /></mesh><Frame3D size={[size + 0.08, size + 0.08, 0]} color={C.soft} opacity={0.4} /></group>;
}

/** Зв’язки: товщина — модуль ваги або градієнта, колір — знак. Хвиля показує прямий і зворотний проходи. */
function Edges() {
  const sizes = useLab((s) => s.net.sizes), ref = useRef<InstancedMesh>(null), fade = useFade();
  const list = useMemo(() => sizes.slice(0, -1).flatMap((n, l) => Array.from({ length: n * sizes[l + 1] }, (_, k) => ({ l, k, a: nodePos(sizes, l, k % n), b: nodePos(sizes, l + 1, Math.floor(k / n)) }))), [sizes]);
  const w = useRef(new Float32Array(0));
  if (w.current.length !== list.length) w.current = new Float32Array(list.length);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const { net, show, playing } = useLab.getState(), src = show === 'weights' ? net.W : net.gW, L = sizes.length - 1;
    const mx = src.map((x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-9));
    // Прохід: спершу хвиля вперед (дані), потім назад (градієнт)
    const wave = playing ? (anim.t * 1.6) % (2 * L) : -1;
    list.forEach((e, i) => {
      const t = src[e.l][e.k] / (show === 'weights' ? Math.max(1.2, mx[e.l]) : mx[e.l]), v = (w.current[i] = damp(w.current[i], t, 10, 0.016)), a = Math.abs(v);
      dir.set(e.b[0] - e.a[0], e.b[1] - e.a[1], 0);
      const len = dir.length() - TILE, th = 0.012 + a * 0.13;
      o.position.set((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2, -0.1);
      o.quaternion.setFromUnitVectors(up, dir.normalize());
      o.scale.set(Math.max(0.1, len), th, th);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      col.set(v < 0 ? C.err : C.data).multiplyScalar(0.18 + a * 0.85);
      if (wave >= 0) {
        const fwd = Math.max(0, 1 - Math.abs(wave - e.l - 0.5) * 1.4), back = Math.max(0, 1 - Math.abs(2 * L - wave - e.l - 0.5) * 1.4);
        col.lerp(DARKLESS, fwd * 0.5 * (0.25 + a)).lerp(PINK, back * 0.7 * (0.25 + a));
      }
      m.setColorAt(i, col);
    });
    o.quaternion.identity();
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    (m.material as MeshBasicMaterial).opacity = fade.value;
  });
  return <instancedMesh key={list.length} ref={ref} args={[undefined, undefined, list.length]} frustumCulled={false} raycast={() => null}><boxGeometry /><meshBasicMaterial transparent toneMapped={false} /></instancedMesh>;
}
const DARKLESS = new Color('#d9f5ff'), PINK = new Color('#ff6bd0');

const S = 8.4, HILL = 2.6;
/** Вихід мережі як рельєф: висота й колір — p(клас 1). */
function DecisionSurface() {
  const mesh = useRef<Mesh>(null), fade = useFade();
  const geo = useMemo(() => { const g = new PlaneGeometry(S, S, GRID - 1, GRID - 1); g.setAttribute('color', new BufferAttribute(new Float32Array(GRID * GRID * 3), 3)); return g; }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(() => {
    const { maps } = useLab.getState(), p = maps[maps.length - 1][0], pos = geo.attributes.position as BufferAttribute, c = geo.attributes.color as BufferAttribute;
    // PlaneGeometry йде рядками згори, а сітка мережі — знизу
    for (let r = 0; r < GRID; r++) for (let k = 0; k < GRID; k++) {
      const i = r * GRID + k, v = Number.isFinite(p[(GRID - 1 - r) * GRID + k]) ? p[(GRID - 1 - r) * GRID + k] : 0.5;
      pos.setZ(i, damp(pos.getZ(i), (v - 0.5) * HILL, 9, 0.016));
      classColor(pos.getZ(i) / HILL + 0.5, col);
      c.setXYZ(i, col.r, col.g, col.b);
    }
    pos.needsUpdate = c.needsUpdate = true;
    if (mesh.current) (mesh.current.material as MeshBasicMaterial).opacity = 0.92 * fade.value;
  });
  return <mesh ref={mesh} geometry={geo} raycast={() => null}><meshBasicMaterial vertexColors transparent side={2} toneMapped={false} /></mesh>;
}

/** Точки датасету: великі — train, дрібні — validation; помилково класифіковані пульсують. */
function Points() {
  const train = useLab((s) => s.train), val = useLab((s) => s.val);
  const all = useMemo(() => [...train, ...val], [train, val]);
  const at = (p: Float32Array, x: number, y: number) => { const f = (v: number) => Math.max(0, Math.min(GRID - 1, Math.round(((v + 1.2) / 2.4) * (GRID - 1)))); return p[f(y) * GRID + f(x)]; };
  return (
    <Swarm n={all.length} sphere step={(i, t, q) => {
      const d = all[i], isVal = i >= train.length, { maps } = useLab.getState(), p = at(maps[maps.length - 1][0], d.x, d.y), wrong = p >= 0.5 !== (d.label === 1);
      const s = (isVal ? 0.11 : 0.23) * (wrong ? 1.25 + Math.sin(t * 5) * 0.25 : 1);
      q.p = [(d.x / 2.4) * S, (d.y / 2.4) * S, ((Number.isFinite(p) ? p : 0.5) - 0.5) * HILL + 0.22]; q.s = [s, s, s];
      q.c.copy(d.label ? COOL : WARM).lerp(WHITE, wrong ? 0.1 : 0.45); if (wrong) q.c.lerp(RED, 0.55);
    }} />
  );
}
const WHITE = new Color('#ffffff'), RED = new Color('#ff3b62');

export function LabWorld() {
  const sizes = useLab((s) => s.net.sizes), epoch = useLab((s) => s.epoch), show = useLab((s) => s.show), diag = useLab((s) => s.diag);
  const L = sizes.length - 1;
  useFrame(() => {
    const s = useLab.getState();
    if (!s.playing) return;
    // ≈ 14 епох за секунду при швидкості 1×: видно рух, а кадри не втрачаються
    const batches = Math.ceil(s.cfg.n / s.cfg.batch), v = useApp.getState().speed;
    acc.current += Math.min(0.05, anim.dt / Math.max(0.01, v)) * 14 * v * batches;
    const k = Math.min(60, Math.floor(acc.current));
    if (k > 0) { acc.current -= k; s.advance(k); }
  });
  const acc = useRef(0);
  return (
    <>
      <Edges />
      {sizes.slice(0, -1).flatMap((n, l) => Array.from({ length: n }, (_, i) => <NeuronTile key={`${sizes.join()}-${l}-${i}`} l={l} i={i} at={nodePos(sizes, l, i)} size={Math.min(TILE, (17 / n) * 0.8)} />))}
      {['x₁', 'x₂'].map((t, i) => <Label key={t} position={[NET_X0 - 1.3, nodePos(sizes, 0, i)[1], 0]} size={0.6} color={C.soft}>{t}</Label>)}
      {sizes.map((n, l) => <Label key={l} position={[nodePos(sizes, l, 0)[0], 10.1, 0]} size={0.5} color={C.soft}>{l === 0 ? tr('Вхід') : l === L ? '' : tr`Шар ${l}: ${n} нейр.`}</Label>)}
      <NeuronTile key={`out-${sizes.join()}`} l={L} i={0} at={nodePos(sizes, L, 0)} size={TILE} />
      <Label position={[NET_X1, 1.4, 0]} size={0.44} color={C.soft}>sigmoid</Label>
      <group position={[12.4, 0, 0]}>
        <Frame3D size={[S, S, HILL]} color={C.soft} opacity={0.18} />
        <DecisionSurface /><Points />
        <Label position={[0, S / 2 + 1.4, 0]} size={0.62}>{tr('Рішення мережі')}</Label>
        <Label position={[0, S / 2 + 0.7, 0]} size={0.36} color={C.dim}>{tr('висота — імовірність блакитного класу')}</Label>
        <Label position={[0, -S / 2 - 0.7, 0]} size={0.36} color={C.dim}>{tr('великі точки — train, дрібні — validation, червоні — помилки')}</Label>
      </group>
      <Label position={[(NET_X0 + NET_X1) / 2, -10, 0]} size={0.46} color={C.dim}>{show === 'weights' ? tr('товщина — модуль ваги, колір — знак') : tr('товщина — модуль градієнта в останньому batch')}</Label>
      <Label position={[(NET_X0 + NET_X1) / 2, 11.4, 0]} size={0.8} color={diag === 'overfit' || diag === 'diverged' ? C.err : diag === 'good' ? C.learn : C.ink}>{tr`Епоха ${epoch}`}</Label>
    </>
  );
}
