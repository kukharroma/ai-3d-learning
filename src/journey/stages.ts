/** Етапи подорожі запиту. Живі числа беруться з trace міні-GPT, код і формули — з бази знань. */
import { num, percent, quote, tr } from '../i18n/index.ts';
import type { SceneId } from '../content/registry';
import type { Embedder } from '../engine/embedder';
import { RELEVANCE_THRESHOLD } from '../engine/rag';
import { showToken } from '../engine/tokenizer';
import { MAX_NEW, type Run } from '../store/run';
import type { Models } from '../store/models';
import { RAG_DEFAULTS, runRag, type RagResult } from '../store/rag';
import type { Anchor } from '../three/camera';

export type PhaseId = 'system' | 'input' | 'transformer' | 'output' | 'loop';
export const PHASES: { id: PhaseId; title: string; color: string }[] = [
  { id: 'system', title: tr('Система'), color: '#ffc857' },
  { id: 'input', title: tr('Вхід'), color: '#5cd6ff' },
  { id: 'transformer', title: 'Transformer', color: '#a486ff' },
  { id: 'output', title: tr('Вихід'), color: '#4ef0a8' },
  { id: 'loop', title: tr('Цикл'), color: '#5cd6ff' },
];

export interface Ctx { m: Models; run: Run; rag: RagResult; layer: number; head: number; gen: number }
export interface StageData { input: string; transform: string; output: string; next: string; math?: { tex: string; note?: string }[] }
export interface Stage {
  id: string; title: string; phase: PhaseId; scene: SceneId;
  /** Термін бази знань: звідси формула, код і «детальніше» */
  term: string;
  now: string;
  data: (c: Ctx) => StageData;
  anchor?: Anchor;
}

let ragCache: { e: Embedder; q: string; r: RagResult } | null = null;
export function journeyRag(e: Embedder, query: string): RagResult {
  if (ragCache?.e !== e || ragCache.q !== query) ragCache = { e, q: query, r: runRag(e, { ...RAG_DEFAULTS, query }) };
  return ragCache.r;
}

const n2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '−∞').replace('-', '−');
const vec = (a: ArrayLike<number>, n = 4) => `[${Array.from({ length: n }, (_, i) => n2(a[i])).join(', ')}, …]`;
const rms = (a: Float32Array) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
const pct = (p: number) => percent((p * 100).toFixed(p < 0.1 ? 1 : 0));
const tk = (c: Ctx, id: number) => quote(showToken(c.m.tok.token(id)));
const lastOf = (c: Ctx, a: Float32Array) => { const { T } = c.run.steps[0].trace, d = c.m.gpt.cfg.dim; return a.subarray((T - 1) * d, T * d); };

export function attnRow(c: Ctx): { id: number; w: number }[] {
  const { layers, T, total } = c.run.steps[0].trace, o = c.head * T * total + (T - 1) * total;
  return c.run.promptIds.map((id, i) => ({ id, w: layers[c.layer].attn[o + i] }));
}

export const STAGES: Stage[] = [
  {
    id: 'request', title: tr('Запит входить у систему'), phase: 'system', scene: 'agents', term: 'orchestrator', anchor: { at: [-13, 5, 0], d: 34 },
    now: tr('Перед моделлю стоїть звичайний backend. Guardrails перевіряють вхід, а orchestrator вирішує, що потрібно запиту: відповідь одразу, пошук документів чи інструменти.'),
    data: (c) => ({
      input: tr`Рядок **«${c.run.prompt}»**, ${c.run.prompt.length} символів.`,
      transform: tr('Перевірка довжини та політик, вибір моделі й маршруту. Тут ще немає нейромережі: це код, правила й черги.'),
      output: tr('Прийнятий запит і маршрут: спершу пошук, потім генерація.'),
      next: tr('Текст запиту йде в пошук за змістом.'),
    }),
  },
  {
    id: 'retrieve', title: tr('Пошук документів'), phase: 'system', scene: 'rag', term: 'semantic-search',
    now: tr('Модель ембедингів перетворює запит на вектор, а векторна база шукає найближчі фрагменти. Обчислення справжні, база знань — навчальна.'),
    data: (c) => {
      const h = c.rag.found.hits[0];
      return {
        input: tr('Текст запиту.'),
        transform: tr`Запит → вектор із 32 чисел. Порівняно ${c.rag.found.comparisons} векторів замість ${c.rag.chunks.length + 0}: ${c.rag.index.centroids.length} центроїдів і фрагменти ${c.rag.found.probed.length} найближчих комірок.`,
        output: !c.rag.known ? tr('Модель ембедингів не знає жодного слова запиту, тож шукати немає за чим.') : h ? tr`Найближчий фрагмент: **${h.chunk.title}**, cos = ${n2(h.score)}. ${c.rag.relevant ? tr`Поріг ${RELEVANCE_THRESHOLD} пройдено.` : tr`Це нижче порога ${RELEVANCE_THRESHOLD}: документ не стосується запиту, і в контекст його не додають.`}` : tr('Нічого не знайдено.'),
        next: c.rag.relevant ? tr('У production фрагмент додали б у контекст. Міні-GPT не вміє читати документи, тому тут вона відповідає лише зі своїх ваг.') : tr('Далі йде лише сам запит.'),
        math: h ? [{ tex: `\\cos(q, d) = \\frac{q \\cdot d}{\\lVert q\\rVert\\,\\lVert d\\rVert} = ${h.score.toFixed(3)}` }] : undefined,
      };
    },
  },
  {
    id: 'assemble', title: tr('Складання контексту'), phase: 'system', scene: 'context', term: 'context-window',
    now: tr('Клієнт збирає все, що побачить модель, в одну послідовність. Модель не пам’ятає попередніх викликів: чого немає тут, того для неї не існує.'),
    data: (c) => {
      const T = c.run.promptIds.length, ctx = c.m.gpt.cfg.ctx;
      return {
        input: tr('Запит користувача і службова розмітка діалогу.'),
        transform: tr('Chat-шаблон міні-GPT: `<bos><user>` запит `<assistant>`. Великі моделі додають сюди system prompt, історію, документи й описи інструментів.'),
        output: tr`${T} токенів входу з ${ctx} можливих. ${MAX_NEW} токенів зарезервовано під відповідь.`,
        next: tr('Готовий рядок іде в токенізатор.'),
        math: [{ tex: `T_{in} + T_{out} \\le ${ctx} \\quad\\Rightarrow\\quad ${T} + ${MAX_NEW} = ${T + MAX_NEW}` }],
      };
    },
  },
  {
    id: 'tokenize', title: 'Tokenization', phase: 'input', scene: 'llm', term: 'tokenization',
    now: tr('Слова діляться на символи, а потім сусідні пари зливаються у порядку, вивченому на корпусі. Крапка «·» перед словом — це пробіл.'),
    data: (c) => {
      const ids = c.run.promptIds.slice(2, -1);
      const words = c.run.prompt.trim().split(/\s+/).length;
      return {
        input: tr`Текст: ${words} ${words === 1 ? tr('слово') : words < 5 ? tr('слова') : tr('слів')}.`,
        transform: tr`BPE застосовує до ${c.m.tok.merges.length} правил злиття, починаючи з найраніших.`,
        output: ids.map((i) => `\`${showToken(c.m.tok.token(i))}\``).join(' '),
        next: tr`${ids.length} токенів тексту та 3 службові.`,
      };
    },
  },
  {
    id: 'ids', title: 'Token IDs', phase: 'input', scene: 'llm', term: 'token-ids',
    now: tr('Кожен токен замінюють його номером у словнику. Самі числа змісту не мають: 5 не «більше» за 4, це лише адреса рядка.'),
    data: (c) => ({
      input: tr`${c.run.promptIds.length} токенів.`,
      transform: tr`Пошук у словнику на ${c.m.gpt.cfg.vocab} записів, як у HashMap.`,
      output: `\`[${c.run.promptIds.join(', ')}]\``,
      next: tr('Масив цілих чисел форми `[T]`.'),
    }),
  },
  {
    id: 'embed', title: 'Embeddings', phase: 'input', scene: 'llm', term: 'embeddings',
    now: tr('Номер токена вибирає рядок навченої таблиці. Відтепер токен — це точка в просторі з 96 вимірами.'),
    data: (c) => {
      const t = c.run.steps[0].trace, d = c.m.gpt.cfg.dim, i = Math.min(2, t.T - 1);
      return {
        input: tr`ID форми \`[${t.T}]\`.`,
        transform: tr`Таблиця \`${c.m.gpt.cfg.vocab} × ${d}\`: просто читання рядка, без множення.`,
        output: tr`Матриця \`[${t.T}, ${d}]\`. Токен ${tk(c, t.tokens[i])} → \`${vec(t.embed.subarray(i * d))}\``,
        next: tr('Вектори, які ще не знають ні про сусідів, ні про своє місце в реченні.'),
      };
    },
  },
  {
    id: 'position', title: 'Positional Information', phase: 'input', scene: 'llm', term: 'positional',
    now: tr('Attention сама не бачить порядку слів. RoPE кодує позицію обертанням: пари координат Q і K повертаються на кут, пропорційний номеру токена.'),
    data: (c) => {
      const T = c.run.promptIds.length;
      return {
        input: tr`Позиції 0…${T - 1}.`,
        transform: tr('Кожна з 12 пар вимірів голови має свою частоту. Перша пара обертається швидко, остання майже стоїть.'),
        output: tr`Кут першої пари для останнього токена: ${T - 1} рад; для сьомої: ${n2((T - 1) / 10000 ** (12 / 24))} рад.`,
        next: tr('У міні-GPT обертання застосовують усередині attention до Q і K, а не до самих ембедингів.'),
        math: [{ tex: `\\theta_{p} = \\frac{pos}{10000^{2p/24}},\\qquad pos=${T - 1}` }],
      };
    },
  },
  {
    id: 'norm', title: 'RMSNorm', phase: 'transformer', scene: 'llm', term: 'norm',
    now: tr('Перед attention вектор ділять на його середньоквадратичне значення. Масштаб стає стабільним, напрям зберігається.'),
    data: (c) => {
      const L = c.run.steps[0].trace.layers, x = lastOf(c, c.layer ? L[c.layer - 1].resid2 : c.run.steps[0].trace.embed), y = lastOf(c, L[c.layer].norm1);
      return {
        input: tr`Вектор останнього токена: \`${vec(x)}\``,
        transform: tr`RMS = ${rms(x).toFixed(3)}. Кожну координату ділять на це число й множать на навчений коефіцієнт.`,
        output: tr`\`${vec(y)}\`, новий RMS = ${rms(y).toFixed(3)}`,
        next: tr('Нормований вектор іде в три проєкції.'),
        math: [{ tex: `\\mathrm{RMS}(x)=\\sqrt{\\tfrac{1}{96}\\sum x_i^2} = ${rms(x).toFixed(3)}` }],
      };
    },
  },
  {
    id: 'qkv', title: 'Query, Key, Value', phase: 'transformer', scene: 'llm', term: 'qkv',
    now: tr('Один вектор множиться на три різні матриці. Q каже, що токен шукає, K — за чим його знайти, V — що він передасть.'),
    data: (c) => {
      const l = c.run.steps[0].trace.layers[c.layer], o = c.head * 24;
      return {
        input: tr`Нормований \`x\` форми \`[${c.run.steps[0].trace.T}, 96]\`.`,
        transform: tr(`Множення на W_Q, W_K, W_V (по \`96 × 96\`). Результат ділять на 4 голови по 24 виміри. Далі Q і K обертає RoPE.`),
        output: tr`Голова ${c.head + 1}, останній токен:\n- q = \`${vec(lastOf(c, l.q).subarray(o), 3)}\`\n- k = \`${vec(lastOf(c, l.k).subarray(o), 3)}\`\n- v = \`${vec(lastOf(c, l.v).subarray(o), 3)}\``,
        next: tr('K і V записуються в KV cache. Q іде порівнювати себе з ключами.'),
        math: [{ tex: 'q = xW_Q,\\quad k = xW_K,\\quad v = xW_V' }],
      };
    },
  },
  {
    id: 'attention', title: 'Self-Attention', phase: 'transformer', scene: 'llm', term: 'attention-matrix',
    now: tr('Q кожного токена скалярно множиться на K усіх попередніх. Softmax робить із оцінок ваги, що в сумі дають 1. Майбутні токени закриває маска.'),
    data: (c) => {
      const row = attnRow(c), top = [...row].sort((a, b) => b.w - a.w).slice(0, 3), { layers, T, total } = c.run.steps[0].trace;
      const s = layers[c.layer].scores, o = c.head * T * total + (T - 1) * total, i = row.indexOf(top[0]);
      return {
        input: tr`Q і K голови ${c.head + 1} шару ${c.layer + 1}.`,
        transform: tr`Матриця оцінок \`${T} × ${T}\`, поділена на √24, потім softmax у кожному рядку.`,
        output: tr`Останній токен дивиться на ${top.map((t) => `${tk(c, t.id)} (${pct(t.w)})`).join(', ')}.`,
        next: tr('Ваги множаться на V: кожен токен збирає інформацію з тих, на кого дивиться.'),
        math: [{ tex: `\\mathrm{softmax}\\!\\left(\\tfrac{q\\cdot k}{\\sqrt{24}}\\right):\\; ${s[o + i].toFixed(2)} \\to ${row[i].w.toFixed(2)}` }],
      };
    },
  },
  {
    id: 'heads', title: 'Multi-Head Attention', phase: 'transformer', scene: 'llm', term: 'multi-head',
    now: tr('Чотири голови роблять те саме паралельно, але з різними вагами, тому шукають різне. Їхні результати склеюють і змішують матрицею W_O.'),
    data: (c) => {
      const best = [0, 1, 2, 3].map((head) => { const r = attnRow({ ...c, head }); return r.reduce((a, b) => (b.w > a.w ? b : a)); });
      return {
        input: tr('4 вектори по 24 числа для кожного токена.'),
        transform: tr('Конкатенація в 96 чисел, потім множення на `W_O`.'),
        output: tr`Куди найбільше дивиться останній токен:\n${best.map((b, i) => tr`- голова ${i + 1}: ${tk(c, b.id)}, ${pct(b.w)}`).join('\n')}`,
        next: tr('Одна правка до вектора токена.'),
        math: [{ tex: '4 \\times 24 = 96' }],
      };
    },
  },
  {
    id: 'residual', title: 'Residual Connection', phase: 'transformer', scene: 'llm', term: 'residual',
    now: tr('Результат attention не замінює вектор, а додається до нього. Початкова інформація проходить крізь усі шари, і градієнт теж.'),
    data: (c) => {
      const l = c.run.steps[0].trace.layers[c.layer], a = lastOf(c, l.attnOut), r = lastOf(c, l.resid1);
      const x = c.layer ? lastOf(c, c.run.steps[0].trace.layers[c.layer - 1].resid2) : lastOf(c, c.run.steps[0].trace.embed);
      return {
        input: tr`x (RMS ${rms(x).toFixed(2)}) і правка attention (RMS ${rms(a).toFixed(2)}).`,
        transform: tr('Поелементне додавання.'),
        output: `\`${vec(r)}\`, RMS ${rms(r).toFixed(2)}`,
        next: tr('Оновлений вектор знову нормують і подають у FFN.'),
        math: [{ tex: `${x[0].toFixed(2)} + (${a[0].toFixed(2)}) = ${r[0].toFixed(2)}`, note: tr('Перша координата останнього токена.') }],
      };
    },
  },
  {
    id: 'ffn', title: 'Feed Forward Network', phase: 'transformer', scene: 'llm', term: 'ffn',
    now: tr('Кожен токен окремо проходить через маленьку мережу: розширення, нелінійний вентиль SwiGLU, стиснення. Тут лежить половина й більше параметрів шару.'),
    data: (c) => {
      const t = c.run.steps[0].trace, h = t.layers[c.layer].ffnHidden.subarray((t.T - 1) * 192, t.T * 192);
      const active = h.filter((x) => Math.abs(x) > 0.1).length;
      return {
        input: `\`[${t.T}, 96]\``,
        transform: tr('96 → 192 → 96. Один шлях вирішує, що пропустити, другий несе значення.'),
        output: tr`Помітно активні ${active} зі 192 прихованих нейронів останнього токена.`,
        next: tr('Друга правка додається до residual-магістралі. Шар завершено.'),
        math: [{ tex: '3 \\cdot 96 \\cdot 192 = 55\\,296', note: tr('Параметри FFN одного шару проти 36 864 у attention.') }],
      };
    },
  },
  {
    id: 'layers', title: tr('Повторення шарів'), phase: 'transformer', scene: 'llm', term: 'transformer-layer',
    now: tr('Блок повторюється чотири рази з різними вагами. Logit lens показує, яке слово модель назвала б, якби зупинилась після кожного шару.'),
    data: (c) => {
      const lens = lensOf(c);
      return {
        input: tr('Вихід першого шару.'),
        transform: tr('Ще три проходи attention → FFN.'),
        output: lens.map((l, i) => tr`- після шару ${i + 1}: ${tk(c, l.id)}, ${pct(l.p)}`).join('\n'),
        next: tr('Фінальний hidden state останнього токена.'),
        math: [{ tex: '4 \\cdot 92\\,352 + 73\\,728 + 96 = 443\\,232', note: tr('Шари + таблиця ембедингів + фінальна норма = усі параметри міні-GPT.') }],
      };
    },
  },
  {
    id: 'gpu', title: tr('Де це виконується'), phase: 'transformer', scene: 'hardware', term: 'matmul', anchor: { at: [0, 45.4, 0], d: 34, dir: [0.1, 0.12, 1] },
    now: tr('Усі попередні етапи — множення матриць. На GPU їх ділять на плитки й рахують паралельно. Міні-GPT достатньо мала, щоб працювати на CPU у твоєму браузері.'),
    data: (c) => {
      const t = c.run.steps[0].trace;
      return {
        input: tr`${t.T} векторів і ${num(c.m.gpt.params.length)} ваг.`,
        transform: tr('Операція multiply-accumulate: `sum += a * b`.'),
        output: tr`${(t.macs / 1e6).toFixed(2)} млн MAC за прохід. У твоєму браузері вся генерація тривала ${c.run.ms.toFixed(0)} мс.`,
        next: tr('Той самий результат, який рахував би GPU, лише повільніше.'),
        math: [{ tex: 'C_{ij} = \\sum_k A_{ik} B_{kj}' }],
      };
    },
  },
  {
    id: 'logits', title: 'Output Logits', phase: 'output', scene: 'llm', term: 'logits',
    now: tr('Останній вектор порівнюють з ембедингом кожного токена словника. Що більший скалярний добуток, то доречніший токен.'),
    data: (c) => {
      const { dist } = c.run.steps[0], r = dist.ranked;
      return {
        input: tr('Hidden state останнього токена: 96 чисел.'),
        transform: tr`Множення на таблицю ембедингів \`${c.m.gpt.cfg.vocab} × 96\`. Міні-GPT використовує ту саму таблицю, що й на вході (weight tying).`,
        output: tr`${c.m.gpt.cfg.vocab} логітів. Найбільші: ${r.slice(0, 3).map((x) => `${tk(c, x.id)} ${n2(x.logit)}`).join(', ')}.`,
        next: tr('Довільні числа, які ще не є ймовірностями.'),
        math: [{ tex: `\\text{logit}_v = h \\cdot E_v,\\quad \\max = ${r[0].logit.toFixed(2)}` }],
      };
    },
  },
  {
    id: 'softmax', title: tr('Softmax і Temperature'), phase: 'output', scene: 'llm', term: 'temperature',
    now: tr('Логіти ділять на температуру та пропускають через softmax. Рухай повзунки: розподіл перераховується одразу.'),
    data: (c) => {
      const { ranked } = c.run.steps[0].dist, { params } = c.run;
      return {
        input: tr`${ranked.length} логітів і T = ${params.temperature}.`,
        transform: params.temperature <= 0.001 ? tr('T = 0: замість ділення беруть найбільший логіт (greedy).') : tr('Менше T загострює різницю між логітами, більше — згладжує.'),
        output: ranked.slice(0, 4).map((x) => tr`- ${tk(c, x.id)}: ${pct(x.base)} при T = 1 → **${pct(x.tempered)}**`).join('\n'),
        next: tr('Розподіл імовірностей із сумою 1.'),
        math: [{ tex: `p_i = \\frac{e^{z_i/${params.temperature || 'T'}}}{\\sum_j e^{z_j/${params.temperature || 'T'}}}` }],
      };
    },
  },
  {
    id: 'sampling', title: 'Token Sampling', phase: 'output', scene: 'generate', term: 'sampling', anchor: { at: [21, 6, 0], d: 24 },
    now: tr('Top-K і Top-P відсікають малоймовірний хвіст, решту перенормовують. Випадкове число вибирає токен.'),
    data: (c) => {
      const { dist, picked } = c.run.steps[0], { params } = c.run;
      return {
        input: tr`Розподіл на ${dist.ranked.length} токенів.`,
        transform: tr`Top-K = ${params.topK || tr('вимкнено')}, Top-P = ${params.topP}. Лишилось кандидатів: ${dist.kept}. Невизначеність: ${n2(dist.entropy)} біта.`,
        output: tr`Випало ${picked.roll.toFixed(3)} → обрано ${tk(c, picked.id)} (${pct(dist.ranked[picked.rank].final)}).`,
        next: tr('Токен дописують у кінець послідовності.'),
        math: [{ tex: `u = ${picked.roll.toFixed(3)} \\;\\Rightarrow\\; \\min\\{i : \\textstyle\\sum_{j\\le i} p_j > u\\} = ${picked.rank + 1}` }],
      };
    },
  },
  {
    id: 'loop', title: tr('Авторегресійний цикл'), phase: 'loop', scene: 'generate', term: 'autoregressive', anchor: { at: [9, 6.4, 0], d: 60, dir: [0.22, 0.16, 1] },
    now: tr('Новий токен іде тим самим шляхом, але сам: ключі та значення попередніх уже лежать у KV cache.'),
    data: (c) => {
      const s = c.run.steps[c.gen], prev = c.run.steps[c.gen - 1], eos = s.picked.id === c.m.tok.id('<eos>');
      return {
        input: tr`Один токен ${prev ? tk(c, prev.picked.id) : ''} і кеш на ${s.trace.pos0} позицій.`,
        transform: tr`${(s.trace.macs / 1e6).toFixed(2)} млн MAC. Без кешу довелося б перерахувати всі ${s.trace.total} токенів.`,
        output: eos ? tr('Обрано `<eos>`: модель вирішила, що відповідь завершено.') : tr`Наступний токен: ${tk(c, s.picked.id)} (${pct(s.dist.ranked[s.picked.rank].final)} серед ${s.dist.kept} кандидатів).`,
        next: eos ? tr('Цикл зупиняється.') : tr('Знову на вхід. Обраний токен уже не змінити.'),
        math: [{ tex: `x_{t+1} \\sim p(\\cdot \\mid x_{1..${s.trace.total}})` }],
      };
    },
  },
  {
    id: 'response', title: tr('Відповідь'), phase: 'loop', scene: 'generate', term: 'response', anchor: { at: [9, 7.4, 0], d: 60 },
    now: tr('Номери токенів перетворюють назад на текст. Те, що здавалось думкою, — ланцюжок окремих виборів.'),
    data: (c) => ({
      input: tr`${c.run.steps.length} обраних токенів.`,
      transform: tr('Detokenization: склеювання рядків зі словника. Справжні сервіси віддають їх користувачеві одразу, потоком.'),
      output: `**${c.run.text || tr('(порожня відповідь)')}**`,
      next: tr`${c.run.stopped === 'eos' ? tr('Модель сама поставила `<eos>`.') : tr('Зупинено лімітом довжини.')} KV cache зекономив ${pct(1 - c.run.cachedMacs / c.run.naiveMacs)} обчислень. Міні-GPT знає кілька десятків тем: поза ними вона впевнено помиляється.`,
      math: [{ tex: `\\frac{${(c.run.naiveMacs / 1e6).toFixed(0)}\\,\\text{M}}{${(c.run.cachedMacs / 1e6).toFixed(0)}\\,\\text{M}} = ${(c.run.naiveMacs / c.run.cachedMacs).toFixed(1)}\\times`, note: tr('MAC без кешу проти MAC з кешем.') }],
    }),
  },
];

export function lensOf(c: Pick<Ctx, 'm' | 'run'>): { id: number; p: number }[] {
  const { layers, T } = c.run.steps[0].trace, d = c.m.gpt.cfg.dim;
  return layers.map((l) => {
    const z = c.m.gpt.logitLens(l.resid2.subarray((T - 1) * d, T * d));
    let b = 0, s = 0;
    for (let i = 1; i < z.length; i++) if (z[i] > z[b]) b = i;
    for (const x of z) s += Math.exp(x - z[b]);
    return { id: b, p: 1 / s };
  });
}

const EXTRA: Record<string, string> = {
  prompt: 'request', guardrails: 'request', 'embedding-model': 'retrieve', retrieval: 'retrieve', rag: 'retrieve', cosine: 'retrieve', 'vector-db': 'retrieve', 'input-tokens': 'assemble', 'system-prompt': 'assemble',
  'self-attention': 'attention', transformer: 'layers', 'hidden-states': 'layers', 'weights-biases': 'qkv', parameters: 'layers', softmax: 'softmax', 'top-k': 'sampling', 'top-p': 'sampling', 'kv-cache': 'loop', gpu: 'gpu', 'tensor-cores': 'gpu', llm: 'layers', inference: 'request',
};
export const stageForTerm = (term: string): Stage | undefined => STAGES.find((s) => s.term === term) ?? STAGES.find((s) => s.id === EXTRA[term]);
