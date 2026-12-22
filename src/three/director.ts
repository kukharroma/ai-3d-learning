/** Режисер: перетворює зміни стану (режим, сцена, вибір, крок, кадр подорожі) на рухи камери. */
import type { SceneId } from '../content/registry';
import { anchorFor, homePose, isTop } from '../scenes/anchors';
import { STEPS } from '../scenes/steps';
import { useHardware } from '../scenes/hardware/store';
import { useTraining } from '../scenes/training/store';
import { useApp } from '../store/app';
import { useJourney } from '../journey/store';
import { anchorPose, currentPose, fly, rig, setLimits, type Pose } from './camera';

type State = ReturnType<typeof useApp.getState>;
const poses = new Map<string, Pose>();
const sceneOf = (s: State): SceneId => (s.mode === 'explore' ? s.explore.scene : useJourney.getState().sceneAt(s.journey.frame));
const keyOf = (s: State) => `${s.mode}:${sceneOf(s)}`;

/** Далекий старт, щоб нова сцена відкривалась плавним наближенням. */
const farther = (p: Pose, k: number): Pose => ({ target: p.target, pos: p.pos.map((x, i) => p.target[i] + (x - p.target[i]) * k) as Pose['pos'] });

const span = (p: Pose) => Math.hypot(p.pos[0] - p.target[0], p.pos[1] - p.target[1], p.pos[2] - p.target[2]);

function enter(s: State, saved?: Pose) {
  const scene = sceneOf(s);
  rig.top = isTop(scene);
  let pose = saved ?? homePose(scene);
  if (s.mode === 'journey') pose = useJourney.getState().poseAt(s.journey.frame) ?? pose;
  else if (!saved && s.explore.selected) { const a = anchorFor(scene, s.explore.selected); if (a) pose = anchorPose(a); }
  setLimits(Math.max(span(homePose(scene)), span(pose)));
  fly(farther(pose, saved ? 1.12 : 1.45), false);
  fly(pose);
}

export function resetCamera() {
  const s = useApp.getState();
  if (s.mode === 'journey') { const p = useJourney.getState().poseAt(s.journey.frame); if (p) return fly(p); }
  fly(homePose(sceneOf(s)));
}

export function startDirector(): () => void {
  enter(useApp.getState());
  // Види всередині сцени: конвеєр, лабораторія чи ландшафт навчання, зони заліза
  const refly = (scene: SceneId) => {
    const s = useApp.getState();
    if (s.mode !== 'explore' || s.explore.scene !== scene) return;
    rig.top = isTop(scene);
    const home = homePose(scene);
    setLimits(span(home));
    fly(home);
  };
  const offs = [
    useTraining.subscribe((s, p) => { if (s.view !== p.view) refly('training'); }),
    useHardware.subscribe((s, p) => { if (s.zone !== p.zone) refly('hardware'); }),
    subscribeApp(),
  ];
  return () => offs.forEach((off) => off());
}

function subscribeApp() {
  return useApp.subscribe((s, prev) => {
    const a = keyOf(prev), b = keyOf(s);
    if (a !== b) {
      const pose = currentPose();
      if (pose) poses.set(a, pose);
      // Повернення в інший режим відновлює його камеру; явний вибір терміна чи етапу важливіший
      const back = s.mode !== prev.mode && s.explore.selected === prev.explore.selected && s.explore.scene === prev.explore.scene && s.journey.frame === prev.journey.frame;
      enter(s, back ? poses.get(b) : undefined);
      return;
    }
    if (s.mode === 'journey') {
      if (s.journey.frame !== prev.journey.frame) { const p = useJourney.getState().poseAt(s.journey.frame); if (p) fly(p); }
      return;
    }
    const { scene, selected } = s.explore;
    if (selected !== prev.explore.selected && selected) {
      const t = anchorFor(scene, selected);
      if (t) fly(anchorPose(t));
      return;
    }
    // Крок екскурсії веде камеру до свого компонента (атлас і генерація керують камерою самі)
    const step = s.explore.steps[scene];
    if (step !== undefined && step !== prev.explore.steps[scene] && scene !== 'atlas' && scene !== 'generate') {
      const def = STEPS[scene][step], a = def?.anchor ?? (def?.term && anchorFor(scene, def.term));
      if (a) fly(anchorPose(a));
    }
  });
}
