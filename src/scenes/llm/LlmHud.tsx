import { LayerHead } from '../../journey/JourneyHud';
import { useJourney } from '../../journey/store';
import { useApp } from '../../store/app';
import { useModels } from '../../store/models';
import { useRun } from '../../store/run';
import { showToken } from '../../engine/tokenizer';
import { Button, Group, Lab, Stat, Truth } from '../../ui/kit';
import { PromptForm } from '../../ui/SamplingControls';
import { AttnGrid } from '../../ui/viz';

export function LlmHud() {
  const m = useModels((s) => s.models), run = useRun((s) => s.run), { layer, head } = useJourney(), openTerm = useApp((s) => s.openTerm);
  if (!m || !run) return null;
  const t = run.steps[0].trace;
  return (
    <Lab title="LLM зсередини">
      <PromptForm />
      <Group title="Що показувати в блоці Transformer"><LayerHead /></Group>
      <Group title="Attention Matrix"><AttnGrid attn={t.layers[layer].attn} T={t.T} total={t.total} head={head} labels={run.promptIds.map((i) => showToken(m.tok.token(i)))} /></Group>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Параметрів" value={m.gpt.params.length.toLocaleString('uk')} /><Stat label="Словник" value={`${m.gpt.cfg.vocab} токенів`} />
        <Stat label="Hidden size" value={`${m.gpt.cfg.dim}`} /><Stat label="Шари × голови" value={`${m.gpt.cfg.layers} × ${m.gpt.cfg.heads}`} />
      </div>
      <div className="flex flex-wrap gap-1.5">{(['parameters', 'weights-biases', 'hidden-states', 'transformer'] as const).map((id) => <Button key={id} className="h-7 px-2.5 text-xs" onClick={() => openTerm(id)}>{{ parameters: 'Parameters', 'weights-biases': 'Weights & Biases', 'hidden-states': 'Hidden States', transformer: 'Transformer' }[id]}</Button>)}</div>
      <Truth kind="real">Кожна клітинка — справжня активація міні-GPT для твого запиту. Це не внутрішні дані комерційних моделей.</Truth>
    </Lab>
  );
}
