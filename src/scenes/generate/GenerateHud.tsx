import { tr } from '../../i18n/index.ts';
import { LayerHead } from '../../journey/JourneyHud';
import { useApp } from '../../store/app';
import { useModels } from '../../store/models';
import { useRun } from '../../store/run';
import { Button, Group, Lab, Stat, Truth } from '../../ui/kit';
import { PromptForm, SamplingControls } from '../../ui/SamplingControls';
import { DistBars } from '../../ui/viz';
import { useGenStep } from './GenerateWorld';

export function GenerateHud() {
  const m = useModels((s) => s.models), run = useRun((s) => s.run), { setStep, set, openTerm } = useApp();
  const gen = useGenStep(run);
  if (!m || !run) return null;
  const s = run.steps[gen], cached = run.steps.slice(0, gen + 1).reduce((a, x) => a + x.trace.macs, 0);
  return (
    <Lab title={tr("Симулятор генерації")} width={330}>
      <PromptForm onRun={() => { setStep('generate', 0); set({ playing: true }); }} />
      <Group title={tr`Розподіл для токена ${gen + 1}`}><DistBars dist={s.dist} tok={m.tok} picked={s.picked.id} n={7} /></Group>
      <SamplingControls />
      <div className="grid grid-cols-2 gap-3">
        <Stat label={tr("Невизначеність")} value={tr`${s.dist.entropy.toFixed(2)} біта`} tone="data" /><Stat label={tr("Кандидатів")} value={tr`${s.dist.kept} з ${s.dist.ranked.length}`} />
        <Stat label={tr("MAC із KV cache")} value={`${(cached / 1e6).toFixed(1)} M`} tone="learn" /><Stat label={tr("Без кешу, вся відповідь")} value={`${(run.naiveMacs / 1e6).toFixed(0)} M`} tone="err" />
      </div>
      <Group title={tr("Attention останнього токена")}><LayerHead /></Group>
      <div className="flex flex-wrap gap-1.5">{([['temperature', 'Temperature'], ['top-k', 'Top-K'], ['top-p', 'Top-P'], ['kv-cache', 'KV Cache']] as const).map(([id, t]) => <Button key={id} className="h-7 px-2.5 text-xs" onClick={() => openTerm(id)}>{t}</Button>)}</div>
      <Truth kind="real">{tr('Логіти, softmax і вибір рахує міні-GPT. Спробуй Temperature 2–3 на розвилках: на початку відповіді варіантів найбільше.')}</Truth>
    </Lab>
  );
}
