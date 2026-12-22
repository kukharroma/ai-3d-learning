/** Команди камері. Єдиний екземпляр CameraControls живе в CameraRig. */
import type CameraControls from 'camera-controls';
import { type Camera, Plane, type Ray, Raycaster, Vector2, Vector3 } from 'three';

export type V3 = [number, number, number];
export interface Pose { pos: V3; target: V3 }
/** Точка інтересу: куди дивитись, з якої відстані й з якого боку */
export interface Anchor { at: V3; d: number; dir?: V3 }

export const FOV_3D = 40;
export const FOV_2D = 10;
/** На скільки далі має стояти «майже ортографічна» 2D-камера, щоб масштаб не змінився */
export const FLAT_RATIO = Math.tan((FOV_3D * Math.PI) / 360) / Math.tan((FOV_2D * Math.PI) / 360);

export const rig: {
  controls: CameraControls | null; flat: boolean; top: boolean; home: number;
  /** Точка, до якої тягне наближення: карта AI підставляє сюди вузол під курсором */
  magnet: ((ray: Ray) => V3 | null) | null;
} = { controls: null, flat: false, top: false, home: 60, magnet: null };

const DEFAULT_DIR: V3 = [0.32, 0.26, 1];

export function anchorPose(a: Anchor): Pose {
  const d = new Vector3(...(a.dir ?? DEFAULT_DIR)).normalize().multiplyScalar(a.d);
  return { target: a.at, pos: [a.at[0] + d.x, a.at[1] + d.y, a.at[2] + d.z] };
}

/** У 2D камера дивиться рівно вздовж осі та стоїть далі. */
function flatten(p: Pose): Pose {
  const dist = Math.hypot(p.pos[0] - p.target[0], p.pos[1] - p.target[1], p.pos[2] - p.target[2]) * FLAT_RATIO;
  const t = p.target;
  return rig.top ? { target: t, pos: [t[0], t[1] + dist, t[2] + dist * 0.0005] } : { target: t, pos: [t[0], t[1], t[2] + dist] };
}

export function fly(p: Pose, animate = true) {
  const q = rig.flat ? flatten(p) : p;
  void rig.controls?.setLookAt(...q.pos, ...q.target, animate);
}
export const flyTo = (a: Anchor, animate = true) => fly(anchorPose(a), animate);

const tmp = new Vector3();
/** Поза в «тривимірних» одиницях, навіть якщо зараз увімкнено 2D. */
export function currentPose(): Pose | null {
  const c = rig.controls;
  if (!c) return null;
  const pos = c.getPosition(tmp).toArray() as V3, target = c.getTarget(new Vector3()).toArray() as V3;
  if (!rig.flat) return { pos, target };
  const k = 1 / FLAT_RATIO;
  return { target, pos: pos.map((x, i) => target[i] + (x - target[i]) * k) as V3 };
}

export function zoomBy(factor: number) {
  const c = rig.controls;
  if (c) void c.dollyTo(c.distance * factor, true);
}
export function orbitBy(azimuth: number, polar: number) { if (!rig.flat) void rig.controls?.rotate(azimuth, polar, true); }
export function panBy(x: number, y: number) {
  const c = rig.controls;
  if (c) void c.truck(x * c.distance * 0.12 / (rig.flat ? FLAT_RATIO : 1), y * c.distance * 0.12 / (rig.flat ? FLAT_RATIO : 1), true);
}

/** Межі наближення для поточної сцени, у «тривимірних» одиницях. */
export function setLimits(home: number) {
  const c = rig.controls, k = rig.flat ? FLAT_RATIO : 1;
  if (!c) return;
  rig.home = home;
  c.minDistance = 1.2 * k;
  c.maxDistance = home * 2.2 * k;
}

const ray = new Raycaster(), ndc = new Vector2(), plane = new Plane(), hit = new Vector3(), dirV = new Vector3(), P = new Vector3(), T = new Vector3();
/**
 * Зум до курсора. Вбудований у camera-controls не знає про зсув кадру під панелі й веде повз ціль,
 * тому масштабуємо позицію та ціль відносно точки під курсором самі.
 */
export function wheelZoom(e: WheelEvent, camera: Camera, el: HTMLElement) {
  const c = rig.controls;
  if (!c) return;
  e.preventDefault();
  const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), k0 = Math.exp(Math.max(-0.45, Math.min(0.45, px * (e.ctrlKey ? 0.012 : 0.0016))));
  const box = el.getBoundingClientRect();
  ray.setFromCamera(ndc.set(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1), camera);
  c.getTarget(T, false);
  plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(dirV), T);
  if (!ray.ray.intersectPlane(plane, hit)) return;
  if (k0 < 1) { const m = rig.magnet?.(ray.ray); if (m) hit.set(...m); }
  c.getPosition(P); c.getTarget(T);
  const d = P.distanceTo(T), k = Math.min(c.maxDistance, Math.max(c.minDistance, d * k0)) / d;
  if (k > 1 && rig.magnet) { P.sub(T).multiplyScalar(k); T.divideScalar(k); P.add(T); } // на карті віддалення повертає до центру рівня
  else { P.sub(hit).multiplyScalar(k).add(hit); T.sub(hit).multiplyScalar(k).add(hit); }
  void c.setLookAt(P.x, P.y, P.z, T.x, T.y, T.z, true);
}
