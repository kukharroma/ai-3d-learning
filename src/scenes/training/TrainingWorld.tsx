import { LabWorld } from './LabWorld';
import { LandscapeWorld } from './LandscapeWorld';
import { PipelineWorld } from './PipelineWorld';
import { useTraining } from './store';

export function TrainingWorld() {
  const view = useTraining((s) => s.view);
  return view === 'lab' ? <LabWorld /> : view === 'landscape' ? <LandscapeWorld /> : <PipelineWorld />;
}
