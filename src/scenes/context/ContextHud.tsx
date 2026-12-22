import { cumulativeInput, type SegmentKind, type Strategy } from '../../engine/context';
import { useApp } from '../../store/app';
import { Button, cx, Group, Lab, Segmented, Slider, Stat, Truth } from '../../ui/kit';
import { KIND, useContextLab, useContextView, WINDOWS, type Source } from './store';

/** 8 192 → «8,2 тис.»; невеликі числа повністю */
export const fmt = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)} млн` : n >= 10000 ? `${Math.round(n / 1000)} тис.` : Math.round(n).toLocaleString('uk'));

const ADD: { kind: SegmentKind; title: string; label: string; tokens: number }[] = [
  { kind: 'user', title: 'Повідомлення', label: 'Нове запитання', tokens: 120 }, { kind: 'assistant', title: 'Відповідь', label: 'Розгорнута відповідь', tokens: 550 },
  { kind: 'docs', title: 'Документ', label: 'Знайдений фрагмент', tokens: 1200 }, { kind: 'tool', title: 'Журнал тестів', label: 'Вивід mvn test', tokens: 2600 }, { kind: 'docs', title: 'Великий PDF', label: 'Договір, 40 сторінок', tokens: 24000 },
];
const STRATEGY: Record<Strategy, string> = {
  error: 'Нічого не викидати. API поверне помилку, якщо запит завеликий.',
  truncate: 'Викидати найстаріше. Просто, але модель забуває початок розмови повністю.',
  compact: 'Замінити старі ходи підсумком. Це ще один виклик моделі, а деталі губляться.',
};
const SOURCES: { id: Source; title: string; what: string; change: string; limit: string; analogy: string }[] = [
  { id: 'weights', title: 'Ваги', what: 'Закономірності й факти, вивчені з корпусу. Їх не можна перелічити чи надійно процитувати.', change: 'Лише новим навчанням.', limit: 'Обриваються на даті збору даних. Рідкісні факти плутаються.', analogy: 'Скомпільований JAR: логіка всередині, правити на льоту не можна.' },
  { id: 'context', title: 'Контекст', what: 'Усе, що надіслано в цьому виклику. Модель бачить його дослівно.', change: 'Щоразу, з кожним запитом.', limit: 'Розмір вікна, ціна й затримка. Після виклику зникає.', analogy: 'Тіло HTTP-запиту до stateless-сервісу.' },
  { id: 'memory', title: 'Зовнішня пам’ять', what: 'Нотатки, які застосунок зберіг і повертає в контекст у нових сесіях.', change: 'Коли агент або код робить запис.', limit: 'Треба вирішити, що записати й коли дістати.', analogy: 'Таблиця user_preferences у PostgreSQL.' },
  { id: 'rag', title: 'RAG', what: 'Фрагменти великої бази документів, знайдені за змістом запиту.', change: 'Щойно переіндексовано документ.', limit: 'Якість відповіді не вища за якість пошуку.', analogy: 'Пошуковий індекс перед відповіддю: read model для LLM.' },
  { id: 'finetune', title: 'Fine-tuning', what: 'Донавчання ваг на прикладах. Добре задає стиль, формат і навички.', change: 'Окремим циклом навчання та випуском.', limit: 'Погано підходить для фактів, що часто змінюються. Потрібні дані та оцінка.', analogy: 'Власна збірка бібліотеки з патчами.' },
];
const QUIZ: { q: string; a: Source; why: string }[] = [
  { q: 'Яка столиця Франції?', a: 'weights', why: 'Поширений факт, багато разів повторений у корпусі.' },
  { q: 'Що я написав два повідомлення тому?', a: 'context', why: 'Історія розмови лежить у поточному вікні.' },
  { q: 'Яку назву проєкту я казав минулого місяця?', a: 'memory', why: 'Та сесія закінчилась. Допоможе лише збережена нотатка.' },
  { q: 'Скільки днів відпустки в нашій компанії?', a: 'rag', why: 'Внутрішній документ, якого немає в корпусі, та ще й змінюється.' },
  { q: 'Завжди пиши відповіді в нашому форматі звіту', a: 'finetune', why: 'Стабільна поведінка на тисячах запитів. Спершу спробуй інструкцію в system prompt.' },
];

export function ContextHud() {
  const s = useContextLab(), { fit, window: win, reserve } = useContextView(), open = useApp((x) => x.openTerm);
  const turns = s.segments.reduce<number[]>((a, x) => { if (!a.length) a.push(0); a[a.length - 1] += x.tokens; if (x.kind === 'user' || x.kind === 'tool') a.push(0); return a; }, []).filter((x) => x > 0);
  const src = SOURCES.find((x) => x.id === s.source), quiz = QUIZ.find((q) => q.a === s.source), w = Math.max(0, WINDOWS.indexOf(s.window));
  return (
    <Lab title="Контекст і пам’ять" width={336}>
      <div className="space-y-1.5">
        <div className="flex h-4 overflow-hidden rounded bg-fill">{fit.kept.map((x) => <span key={x.id} title={`${KIND[x.kind].title}: ${fmt(x.tokens)}`} style={{ width: `${(x.tokens / win) * 100}%`, background: KIND[x.kind].color }} />)}<span className="ml-auto bg-learn/30" style={{ width: `${(reserve / win) * 100}%` }} /></div>
        <div className="grid grid-cols-3 gap-2"><Stat label="Вхід" value={fmt(fit.used)} tone={fit.error ? 'err' : 'data'} /><Stat label="Резерв виходу" value={fmt(reserve)} tone="learn" /><Stat label="Вільно" value={fmt(Math.max(0, fit.budget - fit.used))} /></div>
      </div>
      <Group title="Додати в розмову"><div className="flex flex-wrap gap-1.5">{ADD.map((a) => <Button key={a.title} className="h-7 px-2.5 text-xs" onClick={() => s.add({ kind: a.kind, label: a.label, tokens: a.tokens })}><i className="size-1.5 rounded-full" style={{ background: KIND[a.kind].color }} />{a.title}<span className="num text-dim">{fmt(a.tokens)}</span></Button>)}<Button className="h-7 px-2.5 text-xs" tone="quiet" onClick={s.clear}>Очистити</Button></div></Group>
      <Slider label="Розмір вікна" value={w} min={0} max={WINDOWS.length - 1} onChange={(i) => s.set({ window: WINDOWS[i] })} format={(i) => `${fmt(WINDOWS[i])} токенів`} />
      <Slider label="Резерв під відповідь" value={s.reserve} min={200} max={4000} step={100} onChange={(v) => s.set({ reserve: v })} format={fmt} />
      <Group title="Коли не влазить"><Segmented<Strategy> small label="Стратегія" value={s.strategy} onChange={(strategy) => s.set({ strategy })} options={[{ value: 'error', label: 'Помилка' }, { value: 'truncate', label: 'Truncation' }, { value: 'compact', label: 'Compaction' }]} /><p className="text-xs leading-snug text-dim">{STRATEGY[s.strategy]}</p></Group>
      {turns.length > 1 && <div className="grid grid-cols-2 gap-3"><Stat label="Викликів моделі" value={String(turns.length)} /><Stat label="Вхідних токенів разом" value={fmt(cumulativeInput(turns))} tone="warn" /></div>}
      {turns.length > 1 && <p className="text-xs leading-snug text-dim">Кожен виклик надсилає всю історію, тому сума росте квадратично. Prompt caching здешевлює повторну частину.</p>}
      <Group title="Звідки модель візьме відповідь?">
        <ul className="space-y-1">{QUIZ.map((q) => <li key={q.q}><button type="button" onClick={() => s.set({ source: q.a })} className={cx('w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors', s.source === q.a ? 'bg-white/14 text-ink' : 'bg-fill text-soft hover:text-ink')}>{q.q}</button></li>)}</ul>
        {quiz && <p className="text-[13px] leading-snug"><b className="font-semibold text-learn">{src!.title}.</b> <span className="text-soft">{quiz.why}</span></p>}
      </Group>
      <Group title="Де живе знання">
        <div className="flex flex-wrap gap-1.5">{SOURCES.map((x) => <Button key={x.id} className="h-7 px-2.5 text-xs" tone={s.source === x.id ? 'solid' : 'ghost'} onClick={() => s.set({ source: x.id })}>{x.title}</Button>)}</div>
        {src && <dl className="space-y-1.5 text-[13px] leading-snug">{([['Що це', src.what], ['Коли змінюється', src.change], ['Обмеження', src.limit], ['Для backend-розробника', src.analogy]] as const).map(([k, v]) => <div key={k}><dt className="text-xs text-dim">{k}</dt><dd className="text-soft">{v}</dd></div>)}</dl>}
      </Group>
      <div className="flex flex-wrap gap-1.5">{(['input-tokens', 'output-tokens', 'truncation', 'compaction', 'short-term-memory', 'long-term-memory'] as const).map((id) => <Button key={id} className="h-7 px-2.5 text-xs" onClick={() => open(id)}>{{ 'input-tokens': 'Input Tokens', 'output-tokens': 'Output Tokens', truncation: 'Truncation', compaction: 'Compaction', 'short-term-memory': 'Short-term', 'long-term-memory': 'Long-term' }[id]}</Button>)}</div>
      <Truth kind="sim">Розмова й розміри повідомлень вигадані. Правила ліміту, обрізання та стиснення працюють за справжнім алгоритмом. Реальний контекст міні-GPT видно в Journey.</Truth>
    </Lab>
  );
}
