import type { SceneId } from '../content/registry';
import { useApp } from '../store/app';
import { anchorPose, type Anchor, type Pose } from '../three/camera';
import { AGENT_ANCHORS, AGENT_HOME } from './agents/layout';
import { levelHome } from './atlas/nav';
import { CTX_ANCHORS, CTX_HOME } from './context/layout';
import { GEN_ANCHORS, GEN_HOME } from './generate/layout';
import { HW_ANCHORS, HW_HOME } from './hardware/layout';
import { useHardware } from './hardware/store';
import { ZONE_BY_ID } from './hardware/layout';
import { LLM_ANCHORS, LLM_HOME } from './llm/layout';
import { RAG_ANCHORS, RAG_HOME } from './rag/layout';
import { TRAIN_ANCHORS, TRAIN_HOME } from './training/layout';
import { useTraining } from './training/store';

const ANCHORS: Record<SceneId, Record<string, Anchor>> = {
  atlas: {}, llm: LLM_ANCHORS, generate: GEN_ANCHORS, training: TRAIN_ANCHORS, context: CTX_ANCHORS, rag: RAG_ANCHORS, agents: AGENT_ANCHORS, hardware: HW_ANCHORS,
};
export const anchorFor = (scene: SceneId, term: string): Anchor | undefined => {
  const view = useTraining.getState().view;
  return scene === 'training' && view !== 'pipeline' ? TRAIN_HOME[view] : ANCHORS[scene][term];
};

export function homePose(scene: SceneId): Pose {
  switch (scene) {
    case 'atlas': return levelHome(useApp.getState().explore.path.at(-1)!);
    case 'llm': return anchorPose(LLM_HOME);
    case 'generate': return anchorPose(GEN_HOME);
    case 'training': return anchorPose(TRAIN_HOME[useTraining.getState().view]);
    case 'context': return anchorPose(CTX_HOME);
    case 'rag': return anchorPose(RAG_HOME);
    case 'agents': return anchorPose(AGENT_HOME);
    case 'hardware': return anchorPose(ZONE_BY_ID[useHardware.getState().zone] ?? HW_HOME);
  }
}
/** Сцени, які у 2D видно згори */
export const isTop = (scene: SceneId) => scene === 'training' && useTraining.getState().view === 'landscape';
