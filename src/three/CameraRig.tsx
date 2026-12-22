import { CameraControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import Impl from 'camera-controls';
import { useEffect, useRef } from 'react';
import type { PerspectiveCamera } from 'three';
import { useApp } from '../store/app';
import { FLAT_RATIO, FOV_2D, FOV_3D, rig, setLimits, wheelZoom } from './camera';
import { damp, tickClock } from './clock';
import { startDirector } from './director';

const { ACTION } = Impl;

/** Камера: керування, перехід 2D/3D (dolly zoom) і зсув центру на вільну від панелей ділянку. */
export function CameraRig() {
  const ref = useRef<CameraControls>(null);
  const flat = useApp((s) => s.flat);
  const shift = useRef({ x: 0, y: 0 }), lens = useRef(1);
  const { camera, size, scene, gl } = useThree();
  if (import.meta.env.DEV) Object.assign(window, { __dbg: { camera, scene, gl, rig, app: useApp } });

  useEffect(() => {
    rig.controls = ref.current;
    const stop = startDirector();
    return () => { stop(); rig.controls = null; };
  }, []);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.mouseButtons.left = flat ? ACTION.TRUCK : ACTION.ROTATE;
    c.mouseButtons.right = ACTION.TRUCK;
    c.mouseButtons.wheel = ACTION.NONE; // колесо обробляє wheelZoom
    c.touches.one = flat ? ACTION.TOUCH_TRUCK : ACTION.TOUCH_ROTATE;
    c.touches.two = ACTION.TOUCH_DOLLY_TRUCK;
    if (rig.flat === flat) return;
    rig.flat = flat;
    setLimits(rig.home);
    void c.dollyTo(c.distance * (flat ? FLAT_RATIO : 1 / FLAT_RATIO), true);
    void c.rotateTo(flat ? 0 : 0.3, flat ? (rig.top ? 0.0005 : Math.PI / 2) : rig.top ? 0.8 : 1.3, true);
  }, [flat]);

  useEffect(() => {
    const el = gl.domElement, on = (e: WheelEvent) => wheelZoom(e, camera, el);
    el.addEventListener('wheel', on, { passive: false });
    return () => el.removeEventListener('wheel', on);
  }, [gl, camera]);

  useFrame((_, dt) => {
    const { speed, insets } = useApp.getState(), below = Math.max(insets.bottom, insets.sheet);
    tickClock(dt, speed);
    const cam = camera as PerspectiveCamera, d = Math.min(dt, 0.05);
    cam.fov = damp(cam.fov, flat ? FOV_2D : FOV_3D, 4.2, d);
    const s = shift.current;
    s.x = damp(s.x, (insets.right - insets.left) / 2, 5, d);
    s.y = damp(s.y, below / 2 - 20, 5, d);
    // Панелі звужують сцену: відступаємо зумом об'єктива, не чіпаючи відстань, на якій тримається Semantic Zoom
    const freeW = Math.max(200, size.width - insets.left - insets.right), freeH = Math.max(200, size.height - below - 50);
    const z = 1 / Math.min(2.4, Math.max(1, (1.28 * freeH) / freeW));
    if (rig.controls && Math.abs(z - lens.current) > 0.01) { lens.current = z; void rig.controls.zoomTo(z, true); }
    // Ближня площина росте з відстанню, інакше глибини не вистачає, щоб відрізнити підпис від блоку під ним
    if (rig.controls) cam.near = Math.min(8, Math.max(0.03, rig.controls.distance * 0.04));
    cam.setViewOffset(size.width, size.height, s.x, s.y, size.width, size.height);
  }, -10);

  return <CameraControls ref={ref} makeDefault smoothTime={0.55} draggingSmoothTime={0.12} />;
}
