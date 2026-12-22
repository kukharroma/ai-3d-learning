/** Спільні 3D-примітиви всіх сцен. */
import { localText, needsMono } from './glyphs';
import { Billboard, Line, RoundedBox, Text } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, type Group, InstancedMesh, type Mesh, type MeshBasicMaterial,
  type MeshStandardMaterial, Object3D, type ShaderMaterial, Vector3,
} from 'three';
import { useApp } from '../store/app';
import type { V3 } from './camera';
import { anim, damp } from './clock';
import { C, diverging, sequential } from './palette';

export const FONT = `${import.meta.env.BASE_URL}fonts/Inter_500Medium.ttf`;
export const FONT_MONO = `${import.meta.env.BASE_URL}fonts/JetBrainsMono_500Medium.ttf`;

/** Прозорість цілого піддерева (для Semantic Zoom). Читається щокадру без ре-рендерів. */
export const FadeCtx = createContext<{ value: number }>({ value: 1 });
export const useFade = () => useContext(FadeCtx);

/* ---------- Текст ---------- */
interface LabelProps {
  children: string | number; position?: V3; size?: number; color?: string; mono?: boolean; billboard?: boolean;
  anchor?: 'left' | 'center' | 'right'; anchorY?: 'top' | 'middle' | 'bottom'; maxWidth?: number; opacity?: number; rotation?: V3;
}
export function Label({ children, position = [0, 0, 0], size = 0.5, color = C.ink, mono: wantMono, billboard = true, anchor = 'center', anchorY = 'middle', maxWidth, opacity = 1, rotation }: LabelProps) {
  const ref = useRef<Mesh & { fillOpacity: number; outlineOpacity: number }>(null);
  const mono = wantMono || needsMono(String(children));
  const fade = useFade();
  useFrame(() => {
    const t = ref.current;
    if (!t) return;
    const o = opacity * fade.value;
    if (Math.abs(t.fillOpacity - o) > 0.004) { t.fillOpacity = o; t.outlineOpacity = o * 0.8; }
    t.visible = o > 0.02;
  });
  const text = (
    <Text ref={ref as never} font={mono ? FONT_MONO : FONT} fontSize={size} color={color} anchorX={anchor} anchorY={anchorY} maxWidth={maxWidth}
      textAlign={anchor} lineHeight={1.25} outlineWidth={size * 0.06} outlineColor={C.void} fillOpacity={opacity} outlineOpacity={opacity * 0.8} raycast={() => null}>
      {localText(String(children), mono)}
    </Text>
  );
  return billboard ? <Billboard position={position}>{text}</Billboard> : <group position={position} rotation={rotation}>{text}</group>;
}

/* ---------- Вибір об’єктів ---------- */
export function useHover() {
  const [hover, setHover] = useState(false);
  useEffect(() => {
    if (!hover) return;
    document.body.style.cursor = 'pointer';
    return () => { document.body.style.cursor = ''; };
  }, [hover]);
  return {
    hover,
    bind: {
      onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHover(true); },
      onPointerOut: () => setHover(false),
    },
  };
}

/** Обгортка, що відкриває термін бази знань. Перетягування камери за клік не вважається. */
export function Pick({ term, onPick, children, position }: { term?: string; onPick?: () => void; children: ReactNode | ((hover: boolean) => ReactNode); position?: V3 }) {
  const { hover, bind } = useHover();
  const openTerm = useApp((s) => s.openTerm);
  return (
    <group position={position} {...bind} onClick={(e) => { if (e.delta > 4) return; e.stopPropagation(); if (onPick) onPick(); else if (term) openTerm(term); }}>
      {typeof children === 'function' ? children(hover) : children}
    </group>
  );
}

/* ---------- Світна куля ---------- */
const ORB_VERT = `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
const ORB_FRAG = `uniform vec3 color; uniform float opacity; uniform float power; uniform float base; varying vec3 vN; varying vec3 vV;
void main(){ float f = pow(clamp(1.-abs(dot(normalize(vN),normalize(vV))),0.,1.), power); gl_FragColor = vec4(color*(base+f*1.5), (base*.7+f)*opacity); }`;

export function Orb({ r = 1, color = C.data, opacity = 1, power = 2.2, base = 0.05, detail = 32, inside = false }: { r?: number; color?: string; opacity?: number; power?: number; base?: number; detail?: number; inside?: boolean }) {
  const mat = useRef<ShaderMaterial>(null);
  const fade = useFade();
  const uniforms = useMemo(() => ({ color: { value: new Color(color) }, opacity: { value: opacity }, power: { value: power }, base: { value: base } }), []); // eslint-disable-line
  useFrame(() => {
    if (!mat.current) return;
    const u = mat.current.uniforms;
    u.color.value.set(color);
    u.opacity.value = damp(u.opacity.value, opacity * fade.value, 10, 0.016);
  });
  return (
    <mesh raycast={inside ? () => null : undefined}>
      <sphereGeometry args={[r, detail, detail]} />
      <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={ORB_VERT} fragmentShader={ORB_FRAG} transparent depthWrite={false} blending={AdditiveBlending} />
    </mesh>
  );
}

/* ---------- Плита (компонент пайплайна) ---------- */
export function Slab({ size, color = C.data, active = false, dim = false, hover = false, opacity = 0.9, radius = 0.12 }: {
  size: V3; color?: string; active?: boolean; dim?: boolean; hover?: boolean; opacity?: number; radius?: number;
}) {
  const mat = useRef<MeshStandardMaterial>(null);
  const fade = useFade();
  const glow = active ? 0.55 : hover ? 0.4 : dim ? 0.05 : 0.16;
  useFrame(() => {
    const m = mat.current;
    if (!m) return;
    m.emissiveIntensity = damp(m.emissiveIntensity, glow, 8, 0.016);
    m.opacity = damp(m.opacity, (dim ? opacity * 0.35 : opacity) * fade.value, 8, 0.016);
  });
  return (
    <RoundedBox args={size} radius={Math.min(radius, Math.min(...size) / 2.01)} smoothness={3}>
      <meshStandardMaterial ref={mat} color={C.slab} emissive={color} emissiveIntensity={glow} roughness={0.35} metalness={0.3} transparent opacity={opacity} depthWrite={opacity > 0.5} />
    </RoundedBox>
  );
}

/** Тонка рамка для груп і зон. */
export function Frame3D({ size, color = C.data, opacity = 0.35 }: { size: V3; color?: string; opacity?: number }) {
  const [w, h, d] = size.map((x) => x / 2);
  const pts = useMemo(() => {
    const p: V3[] = [];
    for (const z of [-d, d]) for (const [a, b] of [[[-w, -h], [w, -h]], [[w, -h], [w, h]], [[w, h], [-w, h]], [[-w, h], [-w, -h]]]) p.push([a[0], a[1], z], [b[0], b[1], z]);
    if (d > 0.01) for (const [x, y] of [[-w, -h], [w, -h], [w, h], [-w, h]]) p.push([x, y, -d], [x, y, d]);
    return p;
  }, [w, h, d]);
  return <Wire points={pts} segments color={color} opacity={opacity} width={1} />;
}

/* ---------- Лінії та потоки ---------- */
export function Wire({ points, color = C.data, width = 1.2, opacity = 0.5, segments = false, dashed = false }: { points: V3[]; color?: string; width?: number; opacity?: number; segments?: boolean; dashed?: boolean }) {
  const ref = useRef<Mesh>(null);
  const fade = useFade();
  useFrame(() => {
    const m = ref.current?.material as MeshBasicMaterial | undefined;
    if (m) { m.opacity = damp(m.opacity, opacity * fade.value, 9, 0.016); ref.current!.visible = m.opacity > 0.01; }
  });
  return <Line ref={ref as never} points={points} color={color} lineWidth={width} transparent opacity={opacity} segments={segments} dashed={dashed} dashSize={0.3} gapSize={0.22} depthWrite={false} raycast={() => null} />;
}

/** Плавна крива між двома точками з вигином `bend`. */
export function arc(a: V3, b: V3, bend: V3 = [0, 0, 0], n = 24): V3[] {
  const va = new Vector3(...a), vb = new Vector3(...b), mid = va.clone().add(vb).multiplyScalar(0.5).add(new Vector3(...bend));
  return new CatmullRomCurve3([va, mid, vb]).getPoints(n).map((p) => p.toArray() as V3);
}

const FLOW_VERT = `attribute float phase; uniform float time; uniform float size; uniform vec3 pts[32]; varying float vA; uniform float px;
void main(){ float u = fract(phase + time); float f = u*31.; int i = int(floor(f)); vec3 p = mix(pts[i], pts[min(i+1,31)], fract(f));
vA = smoothstep(0.,.08,u)*smoothstep(1.,.92,u); vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = size*length(modelMatrix[0].xyz)*px*projectionMatrix[1][1]/max(.1,-mv.z); }`;
const FLOW_FRAG = `uniform vec3 color; uniform float opacity; varying float vA; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,.0,d); gl_FragColor = vec4(color*1.6, a*a*vA*opacity); }`;

/** Частинки, що біжать уздовж ламаної: потік даних. */
export function Flow({ points, color = C.data, count = 6, speed = 0.25, size = 0.32, opacity = 1 }: { points: V3[]; color?: string; count?: number; speed?: number; size?: number; opacity?: number }) {
  const mat = useRef<ShaderMaterial>(null);
  const fade = useFade();
  const geo = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('phase', new BufferAttribute(Float32Array.from({ length: count }, (_, i) => i / count), 1));
    return g;
  }, [count]);
  useEffect(() => () => geo.dispose(), [geo]);
  const uniforms = useMemo(() => ({ time: { value: 0 }, size: { value: size }, px: { value: 500 }, color: { value: new Color(color) }, opacity: { value: 0 }, pts: { value: Array.from({ length: 32 }, () => new Vector3()) } }), []); // eslint-disable-line
  useLayoutEffect(() => {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'catmullrom', 0);
    curve.getSpacedPoints(31).forEach((p, i) => uniforms.pts.value[i].copy(p));
  }, [points, uniforms]);
  useFrame(({ size: s, gl }) => {
    if (!mat.current) return;
    const u = mat.current.uniforms;
    u.time.value = (u.time.value + anim.dt * speed) % 1;
    u.color.value.set(color);
    u.size.value = size;
    u.px.value = (s.height * gl.getPixelRatio()) / 2;
    u.opacity.value = damp(u.opacity.value, opacity * fade.value, 8, 0.016);
  });
  return (
    <points geometry={geo} frustumCulled={false} raycast={() => null}>
      <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={FLOW_VERT} fragmentShader={FLOW_FRAG} transparent depthWrite={false} blending={AdditiveBlending} />
    </points>
  );
}

/** Лінія + потік. */
export function Link({ points, color = C.data, active = true, count = 5, speed = 0.25, width = 1.2, opacity = 0.35, size = 0.3 }: { points: V3[]; color?: string; active?: boolean; count?: number; speed?: number; width?: number; opacity?: number; size?: number }) {
  return (
    <>
      <Wire points={points} color={color} width={width} opacity={active ? opacity : opacity * 0.4} />
      <Flow points={points} color={color} count={count} speed={speed} size={size} opacity={active ? 1 : 0} />
    </>
  );
}

/* ---------- Матриця з клітинок ---------- */
const dummy = new Object3D(), col = new Color();
export interface HeatProps {
  data: ArrayLike<number>; rows: number; cols: number; cell?: number; gap?: number; depth?: number; position?: V3; rotation?: V3;
  scale?: 'diverging' | 'attn' | 'learn'; max?: number; opacity?: number; onCell?: (r: number, c: number) => void; onHover?: (rc: [number, number] | null) => void;
  /** Світити лише ці клітинки; решту притлумити */
  mask?: (r: number, c: number) => boolean; cellW?: number;
}
/** Інстансована теплокарта: колір і висота клітинки = значення. Центрована навколо position. */
export function Heat({ data, rows, cols, cell = 0.4, cellW = cell, gap = 0.06, depth = 0.5, position, rotation, scale = 'diverging', max, opacity = 1, onCell, onHover, mask }: HeatProps) {
  const ref = useRef<InstancedMesh>(null);
  const fade = useFade();
  const n = rows * cols;
  const shown = useRef<Float32Array>(new Float32Array(0));
  const lit = useRef<Float32Array>(new Float32Array(0));
  const settled = useRef(false);
  const mx = useMemo(() => { if (max) return max; let m = 1e-9; for (let i = 0; i < n; i++) { const a = Math.abs(data[i]); if (a > m && Number.isFinite(a)) m = a; } return m; }, [data, n, max]);
  if (shown.current.length !== n) { shown.current = new Float32Array(n); lit.current = new Float32Array(n).fill(1); }
  useEffect(() => { settled.current = false; }, [data, mx, mask, rows, cols, cell, cellW, scale]);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const mat = m.material as MeshBasicMaterial;
    mat.opacity = opacity * fade.value;
    m.visible = mat.opacity > 0.01;
    if (settled.current) return;
    let moving = false;
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), c = i % cols, raw = data[i];
      const target = Number.isFinite(raw) ? raw / mx : 0, tl = !mask || mask(r, c) ? 1 : 0.18;
      const v = (shown.current[i] = damp(shown.current[i], target, 9, 0.016)), l = (lit.current[i] = damp(lit.current[i], tl, 9, 0.016));
      if (Math.abs(v - target) > 0.003 || Math.abs(l - tl) > 0.01) moving = true;
      const h = 0.06 + Math.min(1.4, Math.abs(v)) * depth;
      dummy.position.set((c - (cols - 1) / 2) * (cellW + gap), ((rows - 1) / 2 - r) * (cell + gap), h / 2);
      dummy.scale.set(cellW, cell, h);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, (scale === 'diverging' ? diverging(v, col) : sequential(v, col, scale)).multiplyScalar(l));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    settled.current = !moving;
  });
  const at = (e: ThreeEvent<PointerEvent> | ThreeEvent<MouseEvent>): [number, number] => [Math.floor(e.instanceId! / cols), e.instanceId! % cols];
  return (
    <instancedMesh key={n} ref={ref} args={[undefined, undefined, n]} position={position} rotation={rotation}
      raycast={onCell || onHover ? InstancedMesh.prototype.raycast : () => null}
      onClick={onCell && ((e) => { if (e.delta > 4) return; e.stopPropagation(); onCell(...at(e)); })}
      onPointerMove={onHover && ((e) => { e.stopPropagation(); onHover(at(e)); })} onPointerOut={onHover && (() => onHover(null))}>
      <boxGeometry />
      <meshBasicMaterial transparent toneMapped={false} />
    </instancedMesh>
  );
}

/* ---------- Рій ---------- */
export interface Particle { p: V3; s: V3; c: Color; r: number }
/** Багато однакових тіл одним draw call; `step` щокадру описує i-те тіло в момент t. */
export function Swarm({ n, step, sphere = false, opacity = 1, still = false }: { n: number; step: (i: number, t: number, o: Particle) => void; sphere?: boolean; opacity?: number; still?: boolean }) {
  const ref = useRef<InstancedMesh>(null), fade = useFade(), done = useRef<unknown>(null);
  const part = useMemo<Particle>(() => ({ p: [0, 0, 0], s: [1, 1, 1], c: new Color(), r: 0 }), []);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    (m.material as MeshBasicMaterial).opacity = opacity * fade.value;
    m.visible = fade.value > 0.01;
    if (!m.visible || (still && done.current === step)) return;
    for (let i = 0; i < n; i++) {
      part.r = 0;
      step(i, anim.t, part);
      dummy.position.set(...part.p); dummy.rotation.set(0, 0, part.r); dummy.scale.set(Math.max(1e-4, part.s[0]), Math.max(1e-4, part.s[1]), Math.max(1e-4, part.s[2]));
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, part.c);
    }
    dummy.rotation.set(0, 0, 0);
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    done.current = step;
  });
  return (
    <instancedMesh key={n} ref={ref} args={[undefined, undefined, n]} frustumCulled={false} raycast={() => null}>
      {sphere ? <sphereGeometry args={[0.5, 14, 14]} /> : <boxGeometry />}
      <meshBasicMaterial transparent toneMapped={false} />
    </instancedMesh>
  );
}

/* ---------- Анімовані групи ---------- */
/** Плавно рухає та масштабує вміст до цілі. */
export function Glide({ to, scale = 1, children, lambda = 5, from }: { to: V3; scale?: number; children: ReactNode; lambda?: number; from?: V3 }) {
  const ref = useRef<Group>(null);
  useLayoutEffect(() => { ref.current?.position.set(...(from ?? to)); ref.current?.scale.setScalar(from ? 0.001 : scale); }, []); // eslint-disable-line
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const d = Math.min(dt, 0.05);
    g.position.set(damp(g.position.x, to[0], lambda, d), damp(g.position.y, to[1], lambda, d), damp(g.position.z, to[2], lambda, d));
    g.scale.setScalar(Math.max(0.0001, damp(g.scale.x, scale, lambda, d)));
  });
  return <group ref={ref}>{children}</group>;
}

/** Повільне обертання або погойдування. */
export function Spin({ children, speed = 0.2, axis = 'y' }: { children: ReactNode; speed?: number; axis?: 'x' | 'y' | 'z' }) {
  const ref = useRef<Group>(null);
  useFrame(() => { if (ref.current) ref.current.rotation[axis] += anim.dt * speed; });
  return <group ref={ref}>{children}</group>;
}

/** Плавно вмикає та вимикає піддерево. */
export function Fade({ show, children, max = 1 }: { show: boolean; children: ReactNode; max?: number }) {
  const parent = useFade();
  const own = useRef({ value: 0, k: 0 }).current;
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    own.k = damp(own.k, show ? max : 0, 7, Math.min(dt, 0.05));
    own.value = own.k * parent.value;
    if (ref.current) ref.current.visible = own.value > 0.01;
  });
  return <FadeCtx.Provider value={own}><group ref={ref}>{children}</group></FadeCtx.Provider>;
}

/* ---------- Станції та стовпчики ---------- */
/** Невидима область для кліків і наведення. */
export function HitBox({ size, position }: { size: V3; position?: V3 }) {
  return <mesh position={position} visible={false}><boxGeometry args={size} /></mesh>;
}

/** Компонент пайплайна: заголовок, рамка при наведенні, клік відкриває статтю. */
export function Station({ at, size, title, sub, term, color = C.data, active, dim, children, onPick }: {
  at: V3; size: [number, number]; title: string; sub?: string; term?: string; color?: string; active?: boolean; dim?: boolean; children: ReactNode; onPick?: () => void;
}) {
  const [w, h] = size;
  return (
    <group position={at}>
      <Fade show max={dim ? 0.16 : 1}>
        <Pick term={term} onPick={onPick}>
          {(hover) => (
            <>
              <HitBox size={[w, h, 1.5]} />
              {(hover || active) && <Frame3D size={[w, h, 0]} color={color} opacity={active ? 0.75 : 0.45} />}
              <Label position={[0, h / 2 + 1.35, 0]} size={0.78} color={active || hover ? '#ffffff' : C.ink}>{title}</Label>
              {sub && <Label position={[0, h / 2 + 0.55, 0]} size={0.4} color={C.dim}>{sub}</Label>}
            </>
          )}
        </Pick>
        {children}
      </Fade>
    </group>
  );
}

export interface HBar { label: string; value: number; text?: string; color?: string; dim?: boolean; ghost?: number }
function HBarRow({ y, w, bar, h, fs }: { y: number; w: number; bar: HBar; h: number; fs: number }) {
  const main = useRef<Mesh>(null), ghost = useRef<Mesh>(null);
  const fade = useFade();
  useFrame(() => {
    for (const [m, v, o] of [[main.current, bar.value, bar.dim ? 0.18 : 1], [ghost.current, bar.ghost ?? 0, 0.16]] as const) {
      if (!m) continue;
      m.scale.x = Math.max(0.0001, damp(m.scale.x, Math.max(0.004, v) * w, 9, 0.016));
      m.position.x = m.scale.x / 2;
      (m.material as MeshBasicMaterial).opacity = damp((m.material as MeshBasicMaterial).opacity, o * fade.value, 9, 0.016);
    }
  });
  return (
    <group position={[0, y, 0]}>
      <Label mono position={[-0.35, 0, 0]} anchor="right" size={fs * 1.19} color={bar.dim ? C.dim : bar.color ?? C.ink} billboard={false}>{bar.label}</Label>
      {bar.ghost !== undefined && <mesh ref={ghost} position={[0, 0, -0.1]} raycast={() => null}><boxGeometry args={[1, h * 0.86, 0.2]} /><meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} /></mesh>}
      <mesh ref={main} raycast={() => null}><boxGeometry args={[1, h * 0.56, h * 0.7]} /><meshBasicMaterial color={bar.color ?? C.data} transparent opacity={0} toneMapped={false} /></mesh>
      {bar.text && <Label mono position={[Math.max(bar.value, bar.ghost ?? 0) * w + 0.35, 0, 0]} anchor="left" size={fs} color={bar.dim ? C.dim : C.soft} billboard={false}>{bar.text}</Label>}
    </group>
  );
}
/** Горизонтальні стовпчики; value від 0 до 1 відносно ширини w. */
export function HBars({ bars, w = 6, h = 0.8, pitch = h, fs = h * 0.52, position }: { bars: HBar[]; w?: number; h?: number; pitch?: number; fs?: number; position?: V3 }) {
  return <group position={position}>{bars.map((b, i) => <HBarRow key={i} y={((bars.length - 1) / 2 - i) * pitch} w={w} h={h} fs={fs} bar={b} />)}</group>;
}
