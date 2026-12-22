import { tr } from '../../i18n/index.ts';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useApp } from '../../store/app';
import { useTransport } from '../../store/transport';
import { Button, Code, cx, Group, IconButton, Lab, Truth } from '../../ui/kit';
import { checkPolicy, finalReport, GATE, GOAL, PLAN, projectAt, type ToolCall, type Verdict } from './scenario';
import { useAgent, useBeat } from './store';

const Pre = ({ children, tone }: { children: string; tone?: string }) => <pre className={cx('scroll max-h-60 overflow-auto rounded-lg border border-line bg-black/35 p-2.5 font-mono text-xs leading-relaxed whitespace-pre-wrap', tone ?? 'text-soft')}>{children}</pre>;
const CALLS: ToolCall[] = [
  { tool: 'write_file', arg: '/workspace/src/Task.java' }, { tool: 'write_file', arg: '/workspace/../etc/passwd' }, { tool: 'run_command', arg: 'mvn test' },
  { tool: 'run_command', arg: 'rm -rf /workspace' }, { tool: 'browser_open', arg: 'https://free-jars.example/driver' }, { tool: 'git_push', arg: 'feature/tasks-api' },
];
const VERDICT: Record<Verdict, [string, string]> = { allow: [tr('дозволено'), 'text-learn'], ask: [tr('спитати людину'), 'text-warn'], deny: [tr('заборонено'), 'text-err'] };
const HOLD = 2600;

export function AgentsHud() {
  const { beats, i, beat, blocked } = useBeat(), { decision, decide } = useAgent(), { playing, speed, set, setStep, openTerm } = useApp(), setT = useTransport((s) => s.set);
  const [file, setFile] = useState<string | null>(null), { files, log, plan } = projectAt(beats, i), open = files.find((f) => f.path === file), last = i === beats.length - 1;
  useEffect(() => {
    const go = (k: number) => setStep('agents', Math.max(0, Math.min(beats.length - 1, k)));
    setT({
      title: tr`${beat.title}, крок ${i + 1} з ${beats.length}`, text: beat.text, playing, nextLabel: tr('Наступний крок'),
      toggle: () => { if (!playing && last) { decide(null); go(0); } set({ playing: !playing }); }, next: () => { if (!blocked) go(i + 1); }, prev: () => { if (i <= GATE) decide(null); go(i - 1); },
    });
    if (!playing || blocked) return;
    if (last) { set({ playing: false }); return; }
    const t = setTimeout(() => go(i + 1), (HOLD + beat.text.length * 26) / speed);
    return () => clearTimeout(t);
  }, [beat, beats.length, i, playing, speed, blocked, last, set, setStep, setT, decide]);
  useEffect(() => () => setT(null), [setT]);
  const choose = (d: 'approved' | 'rejected') => { decide(d); setStep('agents', GATE + 1); };
  return (
    <>
      <Lab title={tr("Агент створює Spring Boot API")} width={360}>
        <p className="rounded-lg bg-fill px-3 py-2 text-[13px]">{GOAL}</p>
        {blocked && (
          <div className="space-y-2.5 rounded-lg border border-warn/50 bg-warn/8 p-3">
            <p className="text-[13px]"><b className="font-semibold text-warn">{tr('Агент просить дозволу')}</b><br />{tr('Відправити гілку feature/tasks-api та відкрити pull request?')}</p>
            <div className="flex gap-2"><Button tone="solid" onClick={() => choose('approved')}>{tr('Дозволити')}</Button><Button onClick={() => choose('rejected')}>{tr('Відхилити')}</Button></div>
          </div>
        )}
        <Group title={beat.title}>
          {beat.call && <Pre tone="text-data">{beat.call.via === 'mcp' ? JSON.stringify({ jsonrpc: '2.0', id: i, method: 'tools/call', params: { name: beat.call.name, arguments: beat.call.args } }, null, 2) : JSON.stringify({ tool: beat.call.name, arguments: beat.call.args }, null, 2)}</Pre>}
          {beat.diff && <pre className="overflow-x-auto rounded-lg border border-line bg-black/35 p-2.5 font-mono text-xs leading-relaxed">{beat.diff.split('\n').map((l) => <span key={l} className={cx('block', l.startsWith('+') ? 'text-learn' : 'text-err')}>{l}</span>)}</pre>}
          {(beat.result || last) && <Pre>{last ? finalReport(decision) : beat.result!}</Pre>}
        </Group>
        {plan >= 0 && <Group title={tr("План")}><ol className="space-y-1 text-[13px]">{PLAN.map((t, k) => <li key={t} className={cx('flex gap-2', k < plan ? 'text-learn' : k === plan ? 'text-ink' : 'text-dim')}><span className="w-3 text-center">{k < plan ? '✓' : k === plan ? '›' : '·'}</span>{t}</li>)}</ol></Group>}
        {files.length > 0 && <Group title={tr`Файли проєкту: ${files.length}`}><ul className="space-y-1">{files.map((f) => <li key={f.path}><button type="button" onClick={() => setFile(f.path)} className={cx('flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left font-mono text-xs hover:bg-white/12', f.at === i ? 'bg-learn/12 text-learn' : 'bg-fill text-soft')}><span className="truncate">{f.path.split('/').pop()}</span>{f.at === i && <span className="shrink-0 font-sans">{f.edited ? tr('змінено') : tr('новий')}</span>}</button></li>)}</ul></Group>}
        {log.length > 0 && <Group title={tr("Термінал")}><pre className="scroll max-h-44 overflow-auto rounded-lg border border-line bg-black/50 p-2.5 font-mono text-[11px] leading-relaxed">{log.map((l, k) => <span key={k} className={cx('block min-h-4', l.includes('ERROR') || l.startsWith('Caused') ? 'text-err' : l.startsWith('[INFO]') ? 'text-learn' : l.startsWith('$') ? 'text-ink' : 'text-dim')}>{l}</span>)}</pre></Group>}
        <Group title={tr("Що пропустять guardrails")}>
          <ul className="space-y-1.5">{CALLS.map((c) => { const r = checkPolicy(c); return <li key={c.tool + c.arg} className="rounded-md bg-fill px-2 py-1.5 text-xs"><span className="block truncate font-mono text-soft">{c.tool}({c.arg})</span><span className={VERDICT[r.verdict][1]}>{VERDICT[r.verdict][0]}</span><span className="text-dim">: {r.why}</span></li>; })}</ul>
          <p className="text-xs leading-snug text-dim">{tr('Рішення ухвалює звичайний код, а не модель. Тому вказівка на вебсторінці не може його скасувати.')}</p>
        </Group>
        <div className="flex flex-wrap gap-1.5">{([['function-calling', 'Function Calling'], ['mcp', 'MCP'], ['multi-agent', 'Multi-Agent'], ['hitl', 'Human-in-the-loop'], ['guardrails', 'Guardrails']] as const).map(([id, t]) => <Button key={id} className="h-7 px-2.5 text-xs" onClick={() => openTerm(id)}>{t}</Button>)}</div>
        <Truth kind="sim">{tr('Сценарій записано наперед: справжня LLM тут не працює, а Maven не запускається. Правила guardrails вище обчислюються насправді.')}</Truth>
      </Lab>
      <AnimatePresence>
        {open && (
          <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.2 }} aria-label={open.path} className="panel pointer-events-auto absolute top-[68px] left-[448px] z-20 flex max-h-[calc(100%-190px)] w-[min(620px,calc(100vw-470px))] flex-col">
            <header className="flex items-center justify-between gap-3 border-b border-line py-2 pr-2 pl-4"><span className="truncate font-mono text-xs text-soft">{open.path}</span><IconButton icon="close" label={tr("Закрити файл")} onClick={() => setFile(null)} /></header>
            <div className="scroll min-h-0 p-3">{open.path.endsWith('.java') ? <Code lang="java" src={open.content} /> : <Pre>{open.content}</Pre>}</div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
