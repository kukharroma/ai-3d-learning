import { tr } from '../i18n/index.ts';
import { useEffect, useState } from 'react';
import { DEFAULT_PROMPT, MAX_PROMPT_TOKENS, useRun } from '../store/run';
import { useModels } from '../store/models';
import { Button, Group, Icon, ICONS, Slider } from './kit';

export const EXAMPLES = [tr('Чому небо блакитне?'), tr('Як працює LLM?'), tr('Що таке JVM?'), tr('Навіщо потрібен GPU?'), tr('Що таке квантова фізика?')];

export function PromptForm({ onRun }: { onRun?: () => void }) {
  const { prompt, setPrompt } = useRun();
  const tok = useModels((s) => s.models?.tok);
  const [text, setText] = useState(prompt);
  useEffect(() => setText(prompt), [prompt]);
  const go = (p: string) => { setPrompt(p); onRun?.(); };
  const long = tok && tok.encodeChat(text).length > MAX_PROMPT_TOKENS;
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); go(text); }}>
      <label className="block text-[13px] font-medium text-soft" htmlFor="prompt">{tr('Твій запит')}</label>
      <textarea id="prompt" rows={2} maxLength={300} value={text} placeholder={DEFAULT_PROMPT} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(text); } }}
        className="w-full resize-none rounded-lg border border-line bg-black/30 px-3 py-2 text-[15px] outline-none placeholder:text-dim focus:border-data" />
      {long && <p className="text-xs text-warn">{tr('Запит довший за ')}{MAX_PROMPT_TOKENS}{tr(' токенів: зайве буде обрізано.')}</p>}
      <Button type="submit" tone="solid" className="w-full" disabled={!tok}><Icon d={ICONS.play} fill size={14} />{tr('Запустити')}</Button>
      <div className="flex flex-wrap gap-1">{EXAMPLES.filter((x) => x !== prompt).slice(0, 4).map((x) => <button key={x} type="button" onClick={() => go(x)} className="rounded-md bg-fill px-2 py-1 text-xs text-soft hover:text-ink">{x}</button>)}</div>
    </form>
  );
}

export function SamplingControls() {
  const { params, setParams, reseed } = useRun();
  return (
    <Group title={tr("Вибір токена")}>
      <Slider label="Temperature" min={0} max={3} step={0.05} value={params.temperature} onChange={(temperature) => setParams({ temperature })} format={(v) => (v ? v.toFixed(2) : '0, greedy')} />
      <Slider label="Top-K" min={0} max={60} value={params.topK} onChange={(topK) => setParams({ topK })} format={(v) => (v ? String(v) : tr('вимкнено'))} />
      <Slider label="Top-P" min={0.05} max={1} step={0.01} value={params.topP} onChange={(topP) => setParams({ topP })} format={(v) => v.toFixed(2)} />
      <Button onClick={reseed} className="w-full"><Icon d={ICONS.dice} size={15} />{tr('Інші випадкові числа')}</Button>
    </Group>
  );
}
