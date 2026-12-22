import { create } from 'zustand';
import type { SceneId } from '../content/registry';
import { anchorFor, homePose } from '../scenes/anchors';
import { useRun, type Run } from '../store/run';
import { anchorPose, type Pose } from '../three/camera';
import { STAGES, type Stage } from './stages';

/** Кадр timeline: етап, а для циклу генерації ще й номер токена. */
export interface Frame { stage: Stage; gen: number }

const build = (run: Run | null): Frame[] =>
  STAGES.flatMap((stage) => (stage.id === 'loop' ? Array.from({ length: Math.max(0, (run?.steps.length ?? 1) - 1) }, (_, i) => ({ stage, gen: i + 1 })) : [{ stage, gen: stage.id === 'response' ? (run?.steps.length ?? 1) - 1 : 0 }]));

interface S {
  frames: Frame[];
  layer: number; head: number;
  set: (p: Partial<Pick<S, 'layer' | 'head'>>) => void;
  sceneAt: (i: number) => SceneId;
  poseAt: (i: number) => Pose | null;
  frameOf: (stageId: string) => number;
}
export const useJourney = create<S>((set, get) => ({
  frames: build(null),
  layer: 0, head: 0,
  set: (p) => set(p),
  sceneAt: (i) => (get().frames[i] ?? get().frames[0]).stage.scene,
  poseAt: (i) => {
    const { stage } = get().frames[i] ?? get().frames[0];
    const a = stage.anchor ?? anchorFor(stage.scene, stage.term);
    return a ? anchorPose(a) : homePose(stage.scene);
  },
  frameOf: (id) => Math.max(0, get().frames.findIndex((f) => f.stage.id === id)),
}));
useRun.subscribe((s, p) => { if (s.run !== p.run) useJourney.setState({ frames: build(s.run) }); });
