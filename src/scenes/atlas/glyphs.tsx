/** Маленькі тривимірні піктограми вузлів, вписані в сферу радіуса 1. */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { type Group, InstancedMesh, type MeshBasicMaterial, Object3D } from 'three';
import { createRng, gaussian } from '../../engine/rng';
import type { V3 } from '../../three/camera';
import { anim } from '../../three/clock';
import { useFade, Wire } from '../../three/kit';
import type { Glyph } from './levels';

const o = new Object3D();
interface Dot { p: V3; s: V3 }
/** Набір однакових примітивів одним draw call. */
function Bits({ dots, color, sphere = false, opacity = 1 }: { dots: Dot[]; color: string; sphere?: boolean; opacity?: number }) {
  const ref = useRef<InstancedMesh>(null);
  const fade = useFade();
  const done = useRef(false);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    (m.material as MeshBasicMaterial).opacity = opacity * fade.value;
    if (done.current) return;
    dots.forEach((d, i) => { o.position.set(...d.p); o.scale.set(...d.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.instanceMatrix.needsUpdate = true;
    done.current = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, dots.length]} raycast={() => null} frustumCulled={false}>
      {sphere ? <sphereGeometry args={[0.5, 12, 12]} /> : <boxGeometry />}
      <meshBasicMaterial color={color} transparent toneMapped={false} />
    </instancedMesh>
  );
}

export function GlyphMesh({ kind, color }: { kind: Glyph; color: string }) {
  const g = useRef<Group>(null);
  useFrame(() => { if (g.current && kind !== 'plus') g.current.rotation.y = Math.sin(anim.t * 0.35) * 0.5; });
  const { dots, lines, sphere } = useMemo(() => build(kind), [kind]);
  return <group ref={g}><Bits dots={dots} color={color} sphere={sphere} />{lines.length > 0 && <Wire points={lines} segments color={color} opacity={0.5} width={1} />}</group>;
}

function build(kind: Glyph): { dots: Dot[]; lines: V3[]; sphere: boolean } {
  const rng = createRng(kind.length * 97 + kind.charCodeAt(0));
  const dots: Dot[] = [], lines: V3[] = [];
  const cube = (p: V3, s: number | V3) => dots.push({ p, s: typeof s === 'number' ? [s, s, s] : s });
  switch (kind) {
    case 'net': {
      const cols = [3, 4, 2].map((n, c) => Array.from({ length: n }, (_, i): V3 => [(c - 1) * 0.55, (i - (n - 1) / 2) * 0.34, 0]));
      cols.flat().forEach((p) => cube(p, 0.17));
      for (let c = 0; c < 2; c++) for (const a of cols[c]) for (const b of cols[c + 1]) lines.push(a, b);
      return { dots, lines, sphere: true };
    }
    case 'stack': for (let i = 0; i < 5; i++) cube([0, (i - 2) * 0.24, 0], [1, 0.12, 0.7]); break;
    case 'grid': for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const h = 0.08 + rng() * 0.4; cube([(c - 1.5) * 0.28, (1.5 - r) * 0.28, h / 2], [0.23, 0.23, h]); } break;
    case 'loop': for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; cube([Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0], 0.08 + (i / 14) * 0.16); } return { dots, lines, sphere: true };
    case 'cloud': for (let i = 0; i < 46; i++) cube([gaussian(rng) * 0.27, gaussian(rng) * 0.27, gaussian(rng) * 0.27], 0.07); return { dots, lines, sphere: true };
    case 'chain': for (let i = 0; i < 4; i++) cube([(i - 1.5) * 0.36, 0, 0], [0.28, 0.28, 0.28]); lines.push([-0.7, 0, 0], [0.7, 0, 0]); break;
    case 'bars': [0.3, 0.85, 0.55, 0.2, 0.4].forEach((h, i) => cube([(i - 2) * 0.24, h / 2 - 0.4, 0], [0.16, h, 0.16])); break;
    case 'cube': cube([0, 0, 0], 0.42); for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) cube([x * 0.42, y * 0.42, z * 0.42], 0.13); break;
    case 'plus': cube([0, 0, 0], [1, 0.16, 0.16]); cube([0, 0, 0], [0.16, 1, 0.16]); break;
    default: cube([0, 0, 0], 0.55); return { dots, lines, sphere: true };
  }
  return { dots, lines, sphere: false };
}
