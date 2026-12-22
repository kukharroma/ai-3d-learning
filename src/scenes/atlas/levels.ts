/** Дерево рівнів Semantic Zoom. Кожен рівень живе у власних координатах радіуса LEVEL_R. */
import { tr } from '../../i18n/index.ts';
import type { V3 } from '../../three/camera';
import type { Tone } from '../../three/palette';

export const LEVEL_R = 14;

export type Glyph = 'orb' | 'net' | 'stack' | 'grid' | 'loop' | 'cloud' | 'chain' | 'bars' | 'cube' | 'plus';
export type EdgeKind = 'contains' | 'uses' | 'overlaps' | 'flow';

export interface LevelNode {
  id: string; label: string; sub?: string; term?: string;
  pos: V3; r: number; tone: Tone; glyph?: Glyph;
  /** Рівень, у який можна зануритись */
  child?: string;
  /** Напівпрозора оболонка-множина: центр і радіус */
  shell?: { at: V3; r: number };
}
export interface LevelEdge { from: string; to: string; kind: EdgeKind; label?: string; bend?: V3 }
export interface Level {
  id: string; title: string; term: string; text: string;
  nodes: LevelNode[]; edges: LevelEdge[];
  custom?: 'attention' | 'qkv' | 'matmul' | 'diffusion' | 'nn' | 'neuron';
}

const n = (id: string, label: string, pos: V3, r: number, tone: Tone, o: Partial<LevelNode> = {}): LevelNode => ({ id, label, pos, r, tone, ...o });
const e = (from: string, to: string, kind: EdgeKind, label?: string, bend?: V3): LevelEdge => ({ from, to, kind, label, bend });

export const LEVELS: Level[] = [
  {
    id: 'ai', title: 'AI', term: 'ai',
    text: tr('Три вкладені множини: **AI ⊃ ML ⊃ DL**. Решта понять живе на їхніх перетинах. CV та NLP — прикладні галузі, які мають і класичні методи без нейромереж. Transformer — архітектура, RL — парадигма навчання, Agents — спосіб побудови систем.'),
    nodes: [
      n('ai', 'Artificial Intelligence', [-9.4, 10.4, 0], 0.9, 'soft', { term: 'ai', shell: { at: [0, 0, 0], r: 14 } }),
      n('ml', 'Machine Learning', [-5.6, 7.7, 1], 1.05, 'data', { term: 'ml', child: 'ml', glyph: 'loop', shell: { at: [1.2, -0.6, 0], r: 10.7 } }),
      n('dl', 'Deep Learning', [-1.4, 5.5, 1.8], 1.1, 'attn', { term: 'dl', child: 'dl', glyph: 'stack', shell: { at: [2.7, -1, 0], r: 7.7 } }),
      n('symbolic', 'Symbolic AI', [-10.6, 2.6, -1], 0.6, 'soft', { term: 'ai', sub: tr('правила, пошук, логіка') }),
      n('nn', 'Neural Networks', [3.6, 4.3, 0.6], 1.05, 'attn', { term: 'nn', child: 'nn', glyph: 'net' }),
      n('transformer', 'Transformer', [4.6, 0.9, 2.2], 1.2, 'attn', { term: 'transformer', child: 'transformer', glyph: 'stack' }),
      n('genai', 'Generative AI', [-0.9, -1.6, 1.4], 1.1, 'learn', { term: 'genai', child: 'genai', glyph: 'orb' }),
      n('llm', 'LLM', [2.7, -4.1, 2.8], 1.35, 'data', { term: 'llm', child: 'llm', glyph: 'chain' }),
      n('lmm', 'LMM', [6.5, -3.5, 0.8], 1, 'data', { term: 'lmm', child: 'lmm', glyph: 'cube' }),
      n('diffusion', 'Diffusion Models', [8.2, 1.7, -0.8], 0.95, 'learn', { term: 'diffusion', child: 'diffusion', glyph: 'cloud' }),
      n('cv', 'Computer Vision', [8.6, 6.2, 0.5], 1, 'warn', { term: 'cv', child: 'cv', glyph: 'grid' }),
      n('nlp', 'NLP', [7.6, -7.6, 0.4], 1, 'warn', { term: 'nlp', child: 'nlp', glyph: 'chain' }),
      n('rl', 'Reinforcement Learning', [-6.6, 0.4, 1.4], 1, 'warn', { term: 'rl', child: 'rl', glyph: 'loop' }),
      n('agent', 'AI Agents', [-6.4, -6.6, 2], 1.15, 'learn', { term: 'agent', child: 'agent', glyph: 'cube' }),
      n('agentic', 'Agentic AI', [-1, -10.7, 1.6], 1, 'learn', { term: 'agentic', child: 'agentic', glyph: 'net' }),
    ],
    edges: [
      e('ai', 'ml', 'contains'), e('ml', 'dl', 'contains'), e('ai', 'symbolic', 'contains'), e('ml', 'rl', 'contains'),
      e('dl', 'nn', 'contains', tr('будується з')), e('nn', 'transformer', 'contains'), e('genai', 'llm', 'contains'), e('genai', 'diffusion', 'contains', undefined, [0, 1.4, 1.5]), e('agent', 'agentic', 'contains'),
      e('transformer', 'llm', 'uses', tr('архітектура')), e('transformer', 'lmm', 'uses'), e('transformer', 'cv', 'uses', 'ViT'), e('transformer', 'diffusion', 'uses', 'DiT'),
      e('llm', 'lmm', 'uses', tr('+ зір, звук')), e('llm', 'agent', 'uses', tr('мозок агента')), e('rl', 'llm', 'uses', 'RLHF', [0, -1.2, 2]),
      e('rl', 'dl', 'overlaps', 'Deep RL'), e('nlp', 'llm', 'overlaps'), e('cv', 'lmm', 'overlaps', undefined, [3, 0, 0]), e('cv', 'diffusion', 'overlaps'), e('rl', 'agent', 'overlaps', tr('політика дій')),
    ],
  },
  {
    id: 'ml', title: 'Machine Learning', term: 'ml',
    text: tr('Замість правил програміст задає **дані, модель і функцію втрат**. Цикл у центрі повторюється, доки помилка не перестане зменшуватись. Парадигми різняться тим, звідки береться сигнал про помилку.'),
    nodes: [
      n('data', tr('Дані'), [-6.2, 0, 0], 1.1, 'data', { term: 'dataset-prep', glyph: 'grid' }),
      n('model', tr('Модель f(x; θ)'), [0, 2.6, 0], 1.5, 'attn', { term: 'parameters', glyph: 'net', sub: tr('θ — параметри') }),
      n('loss', 'Loss', [4.6, -1.2, 0], 1, 'err', { term: 'loss', glyph: 'bars' }),
      n('update', tr('Оновлення θ'), [0, -3, 0], 1, 'learn', { term: 'gradient-descent', glyph: 'loop' }),
      n('sup', 'Supervised', [-9.6, 6.4, -1], 1, 'data', { term: 'supervised', glyph: 'grid', sub: tr('мітки від людей') }),
      n('unsup', 'Self- / Unsupervised', [-2.4, 8, -1], 1, 'data', { term: 'unsupervised', glyph: 'cloud', sub: tr('сигнал із самих даних') }),
      n('rl', 'Reinforcement', [-9.6, -6, -1], 1, 'warn', { term: 'rl', child: 'rl', glyph: 'loop', sub: tr('винагорода середовища') }),
      n('dl', 'Deep Learning', [9.2, 5, 1], 1.9, 'attn', { term: 'dl', child: 'dl', glyph: 'stack', sub: tr('модель — глибока мережа') }),
      n('classic', tr('Класичні моделі'), [9.4, -5.8, -1], 0.9, 'soft', { term: 'ml', glyph: 'chain', sub: tr('дерева, SVM, регресія') }),
    ],
    edges: [
      e('data', 'model', 'flow', 'x'), e('model', 'loss', 'flow', 'ŷ'), e('loss', 'update', 'flow', tr('градієнт g')), e('update', 'model', 'flow'),
      e('sup', 'data', 'uses'), e('unsup', 'data', 'uses'), e('rl', 'data', 'uses'), e('model', 'dl', 'contains'), e('model', 'classic', 'contains'),
    ],
  },
  {
    id: 'dl', title: 'Deep Learning', term: 'dl',
    text: tr('Багатошарові мережі самі вивчають ознаки: перші шари — прості, глибші — абстрактні. Архітектура визначає, **які позиції входу можуть обмінюватись інформацією**: сусідні (CNN), послідовні (RNN) чи всі з усіма (Transformer).'),
    nodes: [
      n('nn', 'Neural Networks', [-8.4, 3.2, 0], 1.7, 'attn', { term: 'nn', child: 'nn', glyph: 'net', sub: tr('спільна основа') }),
      n('backprop', 'Backpropagation', [-8.4, -4.2, 0], 1.1, 'err', { term: 'backprop', glyph: 'loop', sub: tr('як навчають') }),
      n('cnn', 'CNN', [-1.6, 6.4, 0], 1.1, 'warn', { term: 'cv', child: 'cv', glyph: 'grid', sub: tr('сусідні пікселі') }),
      n('rnn', 'RNN / LSTM', [-1.6, 1.4, 0], 1, 'soft', { term: 'nlp', glyph: 'chain', sub: tr('крок за кроком') }),
      n('transformer', 'Transformer', [-1.6, -4, 0], 1.4, 'attn', { term: 'transformer', child: 'transformer', glyph: 'stack', sub: tr('усі з усіма') }),
      n('diffusion', 'Diffusion', [5.6, 5.4, 0], 1.2, 'learn', { term: 'diffusion', child: 'diffusion', glyph: 'cloud' }),
      n('llm', 'LLM', [6.6, -2, 1], 2.2, 'data', { term: 'llm', child: 'llm', glyph: 'chain', sub: tr('Transformer + текст + масштаб') }),
      n('gpu', 'GPU', [-5.4, -8.4, 0], 0.9, 'warn', { term: 'gpu', glyph: 'cube', sub: tr('зробив глибину можливою') }),
    ],
    edges: [
      e('nn', 'cnn', 'contains'), e('nn', 'rnn', 'contains'), e('nn', 'transformer', 'contains'), e('backprop', 'nn', 'flow'), e('gpu', 'backprop', 'uses'), e('gpu', 'transformer', 'uses'),
      e('transformer', 'llm', 'uses'), e('cnn', 'diffusion', 'uses', 'U-Net'), e('transformer', 'diffusion', 'uses', 'DiT', [2, 0, 1]),
    ],
  },
  {
    id: 'llm', title: 'LLM', term: 'llm',
    text: tr('LLM — функція «послідовність токенів → розподіл наступного токена», яку викликають у циклі. Майже вся вага моделі лежить у **стосі однакових шарів Transformer**.'),
    nodes: [
      n('tok', 'Tokenizer', [-10.4, 0, 0], 1.15, 'data', { term: 'tokenization', glyph: 'chain', sub: tr('текст → ID') }),
      n('emb', 'Embeddings', [-6.2, 0, 0], 1.15, 'data', { term: 'embeddings', glyph: 'grid', sub: tr('ID → вектор') }),
      n('transformer', 'Transformer × N', [0, 0, 0], 2.7, 'attn', { term: 'transformer', child: 'transformer', glyph: 'stack', sub: tr('контекст змінює вектори') }),
      n('logits', 'Logits', [6, 0, 0], 1.1, 'learn', { term: 'logits', glyph: 'bars', sub: tr('оцінка кожного токена') }),
      n('sampling', 'Sampling', [10.2, 0, 0], 1.1, 'learn', { term: 'sampling', glyph: 'orb', sub: tr('вибір') }),
      n('kv', 'KV Cache', [0, -6.4, 0], 1, 'warn', { term: 'kv-cache', glyph: 'grid', sub: tr('пам’ять циклу') }),
      n('params', 'Parameters', [-6.2, -6, 0], 0.9, 'soft', { term: 'parameters', glyph: 'cloud', sub: tr('заморожені знання') }),
    ],
    edges: [
      e('tok', 'emb', 'flow'), e('emb', 'transformer', 'flow'), e('transformer', 'logits', 'flow'), e('logits', 'sampling', 'flow'),
      e('sampling', 'tok', 'flow', tr('новий токен повертається на вхід'), [0, 9, 0]), e('kv', 'transformer', 'uses'), e('params', 'transformer', 'uses'),
    ],
  },
  {
    id: 'transformer', title: 'Transformer', term: 'transformer',
    text: tr('Один шар. **Attention** переносить інформацію між токенами, **FFN** обробляє кожен токен окремо. Обидва лише додають правку до residual-магістралі, тому шари можна складати десятками.'),
    nodes: [
      n('in', 'Hidden state', [-11, 0, 0], 0.9, 'data', { term: 'hidden-states', glyph: 'grid' }),
      n('n1', 'RMSNorm', [-7.8, 0, 0], 0.75, 'soft', { term: 'norm', glyph: 'bars' }),
      n('attn', 'Self-Attention', [-3.4, 0, 0], 2.3, 'attn', { term: 'self-attention', child: 'attention', glyph: 'grid', sub: tr('обмін між токенами') }),
      n('p1', '+', [0.9, 0, 0], 0.6, 'learn', { term: 'residual', glyph: 'plus' }),
      n('n2', 'RMSNorm', [3.1, 0, 0], 0.75, 'soft', { term: 'norm', glyph: 'bars' }),
      n('ffn', 'Feed Forward', [6.6, 0, 0], 1.7, 'warn', { term: 'ffn', child: 'nn', glyph: 'net', sub: tr('обробка кожного токена') }),
      n('p2', '+', [9.8, 0, 0], 0.6, 'learn', { term: 'residual', glyph: 'plus' }),
      n('out', tr('× N шарів'), [12.4, 0, 0], 0.9, 'data', { term: 'transformer-layer', glyph: 'stack' }),
    ],
    edges: [
      e('in', 'n1', 'flow'), e('n1', 'attn', 'flow'), e('attn', 'p1', 'flow'), e('p1', 'n2', 'flow'), e('n2', 'ffn', 'flow'), e('ffn', 'p2', 'flow'), e('p2', 'out', 'flow'),
      e('in', 'p1', 'uses', 'residual', [0, 7, 0]), e('p1', 'p2', 'uses', 'residual', [0, 5.5, 0]),
    ],
  },
  {
    id: 'attention', title: 'Attention', term: 'self-attention', custom: 'attention',
    text: tr('Кожен токен питає (Q), кожен токен оголошує, що в нього є (K) і що він віддасть (V). Матриця в центрі — **справжня увага міні-GPT** для поточного запиту: рядок показує, куди дивиться токен.'),
    nodes: [
      n('qkv', 'Q, K, V', [-9, 0, 0], 2.1, 'data', { term: 'qkv', child: 'qkv', glyph: 'grid', sub: tr('три проєкції входу') }),
      n('softmax', 'Softmax', [-1.2, -7.2, 0], 0.8, 'attn', { term: 'softmax', glyph: 'bars', sub: tr('рядок → сума 1') }),
      n('sum', 'Σ attn · V', [6.4, 0, 0], 1.2, 'attn', { term: 'attention-matrix', glyph: 'chain', sub: tr('зважена сума') }),
      n('heads', 'Heads → W_O', [10.8, 0, 0], 1.3, 'learn', { term: 'multi-head', glyph: 'stack', sub: tr('склеювання голів') }),
    ],
    edges: [e('qkv', 'sum', 'flow', 'V', [0, 7.4, 0]), e('sum', 'heads', 'flow')],
  },
  {
    id: 'qkv', title: 'QKV', term: 'qkv', custom: 'qkv',
    text: tr('Той самий вектор токена тричі множиться на різні **навчені матриці**. Числа справжні: перші 12 вимірів вектора й кути матриць першого шару міні-GPT.'),
    nodes: [n('mm', '×', [-3.4, 0, 0], 1.15, 'warn', { term: 'matmul', child: 'matmul', glyph: 'cube', sub: 'Matrix Multiplication' })],
    edges: [],
  },
  {
    id: 'matmul', title: 'Matrix Multiplication', term: 'matmul', custom: 'matmul',
    text: tr('Дно занурення: рядок × стовпець = сума добутків. Уся LLM — мільярди таких операцій. Вони незалежні одна від одної, тому GPU рахує їх паралельно.'),
    nodes: [
      n('tc', 'Tensor Cores', [7.4, -6.6, 0], 0.9, 'warn', { term: 'tensor-cores', glyph: 'grid', sub: tr('той самий крок у залізі') }),
      n('w', 'Weights', [-7.4, -6.6, 0], 0.9, 'attn', { term: 'weights-biases', glyph: 'cloud', sub: tr('звідки взялися числа') }),
    ],
    edges: [],
  },
  {
    id: 'nn', title: 'Neural Networks', term: 'nn', custom: 'nn',
    text: tr('Шари нейронів, з’єднані вагами. Колір лінії — знак ваги, яскравість — її величина. Обчислення одного шару — це множення вектора на матрицю та нелінійність.'),
    nodes: [
      n('neuron', tr('Один нейрон'), [-0.2, 6.9, 0], 1.3, 'attn', { term: 'neuron', child: 'neuron', glyph: 'orb', sub: tr('зазирни всередину') }),
      n('act', 'Activation', [8.6, 6.2, 0], 0.9, 'warn', { term: 'activation', glyph: 'bars', sub: tr('без неї шари зливаються в один') }),
      n('w', 'Weights & Biases', [-8.8, 6.2, 0], 0.9, 'data', { term: 'weights-biases', glyph: 'cloud', sub: tr('те, що навчається') }),
    ],
    edges: [],
  },
  {
    id: 'neuron', title: 'Neuron', term: 'neuron', custom: 'neuron',
    text: tr('Нейрон — функція з однієї лінії коду: **зважена сума входів + зсув → активація**. Рухомі числа перераховуються наживо.'),
    nodes: [
      n('act', 'Activation', [7.2, 0, 0], 1.3, 'warn', { term: 'activation', glyph: 'bars', sub: 'tanh(z)' }),
      n('mm', 'Σ wᵢxᵢ + b', [0.6, 0, 0], 1.7, 'attn', { term: 'weights-biases', child: 'matmul', glyph: 'orb', sub: tr('рядок множення матриць') }),
    ],
    edges: [e('mm', 'act', 'flow', 'z')],
  },
  {
    id: 'genai', title: 'Generative AI', term: 'genai',
    text: tr('Моделі, що вчать **розподіл даних** і беруть із нього нові зразки. Текст переважно генерують авторегресійно, зображення — дифузією, але межа розмита: є дифузійні мовні моделі та авторегресійні генератори зображень.'),
    nodes: [
      n('dist', tr('Розподіл даних'), [-9, 0, 0], 1.7, 'learn', { term: 'genai', glyph: 'cloud', sub: 'p(x)' }),
      n('llm', 'LLM', [-1.4, 5, 0], 1.8, 'data', { term: 'llm', child: 'llm', glyph: 'chain', sub: tr('токен за токеном') }),
      n('diffusion', 'Diffusion', [-1.4, -1.6, 0], 1.6, 'learn', { term: 'diffusion', child: 'diffusion', glyph: 'cloud', sub: tr('з шуму до зразка') }),
      n('gan', 'GAN, VAE, flow', [-1.4, -7, 0], 1, 'soft', { term: 'genai', glyph: 'net', sub: tr('інші родини') }),
      n('text', tr('Текст, код'), [8, 6, 0], 1, 'data', { term: 'response', glyph: 'chain' }),
      n('image', tr('Зображення, відео'), [8, 0, 0], 1, 'learn', { term: 'cv', glyph: 'grid' }),
      n('audio', tr('Звук, структури білків'), [8, -6, 0], 1, 'warn', { term: 'genai', glyph: 'bars' }),
    ],
    edges: [e('dist', 'llm', 'flow'), e('dist', 'diffusion', 'flow'), e('dist', 'gan', 'flow'), e('llm', 'text', 'flow'), e('diffusion', 'image', 'flow'), e('llm', 'image', 'uses'), e('diffusion', 'audio', 'flow'), e('gan', 'image', 'uses')],
  },
  {
    id: 'lmm', title: 'LMM', term: 'lmm',
    text: tr('Зображення стає послідовністю векторів і заходить у ту саму LLM поруч із текстом. Для attention **патч картинки й слово — однакові токени**.'),
    nodes: [
      n('img', tr('Зображення'), [-11, 4, 0], 1.2, 'warn', { term: 'cv', glyph: 'grid' }),
      n('enc', 'Vision encoder', [-5.8, 4, 0], 1.4, 'attn', { term: 'transformer', child: 'cv', glyph: 'stack', sub: tr('патчі → вектори') }),
      n('proj', 'Projector', [-1.4, 3.2, 0], 0.9, 'learn', { term: 'embeddings', glyph: 'bars', sub: tr('у простір LLM') }),
      n('txt', tr('Текст'), [-11, -4, 0], 1, 'data', { term: 'prompt', glyph: 'chain' }),
      n('tok', 'Tokenizer', [-5.8, -4, 0], 1, 'data', { term: 'tokenization', glyph: 'chain' }),
      n('llm', 'LLM', [4.2, 0, 0], 2.3, 'data', { term: 'llm', child: 'llm', glyph: 'stack', sub: tr('спільна послідовність') }),
      n('out', tr('Відповідь'), [10.4, 0, 0], 1, 'learn', { term: 'response', glyph: 'chain' }),
    ],
    edges: [e('img', 'enc', 'flow'), e('enc', 'proj', 'flow'), e('proj', 'llm', 'flow'), e('txt', 'tok', 'flow'), e('tok', 'llm', 'flow'), e('llm', 'out', 'flow')],
  },
  {
    id: 'cv', title: 'Computer Vision', term: 'cv',
    text: tr('Від пікселів до змісту. CNN ковзає маленьким фільтром по сусідніх пікселях, ViT ріже картинку на патчі та обробляє їх як токени. До глибокого навчання ознаки писали вручну (SIFT, HOG).'),
    nodes: [
      n('px', tr('Пікселі'), [-10, 0, 0], 1.5, 'warn', { term: 'cv', glyph: 'grid', sub: 'H × W × 3' }),
      n('edges', tr('Краї'), [-4.6, 3.6, 0], 1.1, 'data', { term: 'nn', glyph: 'grid', sub: tr('перші шари') }),
      n('parts', tr('Частини'), [0.4, 3.6, 0], 1.1, 'data', { term: 'dl', glyph: 'cube', sub: tr('середні шари') }),
      n('obj', tr('Об’єкти'), [5.4, 3.6, 0], 1.1, 'attn', { term: 'dl', glyph: 'orb', sub: tr('глибокі шари') }),
      n('patch', tr('Патчі → ViT'), [-2, -4, 0], 1.5, 'attn', { term: 'transformer', child: 'transformer', glyph: 'stack', sub: tr('шлях Transformer') }),
      n('cls', tr('Класифікація'), [10.6, 4.6, 0], 0.9, 'learn', { term: 'supervised', glyph: 'bars' }),
      n('det', tr('Детекція, сегментація'), [10.6, -1, 0], 0.9, 'learn', { term: 'cv', glyph: 'grid' }),
      n('gen', tr('Генерація'), [7.4, -6.2, 0], 1, 'learn', { term: 'diffusion', child: 'diffusion', glyph: 'cloud' }),
    ],
    edges: [e('px', 'edges', 'flow'), e('edges', 'parts', 'flow'), e('parts', 'obj', 'flow'), e('px', 'patch', 'flow'), e('obj', 'cls', 'flow'), e('obj', 'det', 'flow'), e('patch', 'det', 'flow'), e('patch', 'gen', 'uses')],
  },
  {
    id: 'nlp', title: 'NLP', term: 'nlp',
    text: tr('Галузь про мову, старша за нейромережі: правила → статистика → word2vec → Transformer. Багато окремих задач тепер розв’язує одна LLM через промпт, але вузькі моделі лишаються дешевшими.'),
    nodes: [
      n('text', tr('Текст'), [-10, 0, 0], 1.2, 'data', { term: 'prompt', glyph: 'chain' }),
      n('tok', 'Tokenization', [-5.6, 0, 0], 1.1, 'data', { term: 'tokenization', glyph: 'chain' }),
      n('llm', 'LLM', [0, 0, 0], 2.1, 'data', { term: 'llm', child: 'llm', glyph: 'stack', sub: tr('одна модель на всі задачі') }),
      n('cls', tr('Класифікація'), [7.4, 7, 0], 0.9, 'learn', { term: 'supervised', glyph: 'bars', sub: tr('спам, тональність') }),
      n('ner', 'NER', [9.4, 2.8, 0], 0.9, 'learn', { term: 'nlp', glyph: 'grid', sub: tr('імена, дати, суми') }),
      n('mt', tr('Переклад'), [9.4, -1.6, 0], 0.9, 'learn', { term: 'transformer', glyph: 'chain', sub: tr('задача, для якої створили Transformer') }),
      n('search', tr('Семантичний пошук'), [7.4, -6.4, 0], 1, 'learn', { term: 'semantic-search', glyph: 'cloud' }),
      n('classic', 'n-grams, TF-IDF', [-3, -7, 0], 0.9, 'soft', { term: 'nlp', glyph: 'bars', sub: tr('класичні методи') }),
    ],
    edges: [e('text', 'tok', 'flow'), e('tok', 'llm', 'flow'), e('llm', 'cls', 'flow'), e('llm', 'ner', 'flow'), e('llm', 'mt', 'flow'), e('llm', 'search', 'flow'), e('tok', 'classic', 'uses'), e('classic', 'search', 'uses')],
  },
  {
    id: 'rl', title: 'Reinforcement Learning', term: 'rl',
    text: tr('Агент діє, середовище відповідає новим станом і винагородою. Правильної відповіді ніхто не показує — агент сам шукає **політику**, що збільшує сумарну винагороду. Так навчають і мовні моделі: RLHF, RL на задачах із перевірюваною відповіддю.'),
    nodes: [
      n('policy', tr('Агент: політика π'), [-6, 1.6, 0], 2, 'attn', { term: 'rl', glyph: 'net', sub: tr('стан → дія') }),
      n('env', tr('Середовище'), [6, 1.6, 0], 2, 'warn', { term: 'rl', glyph: 'cube', sub: tr('гра, робот, користувач') }),
      n('reward', tr('Винагорода'), [0, -5.6, 0], 1.1, 'learn', { term: 'rl', glyph: 'bars', sub: tr('рідкісна й запізніла') }),
      n('rlhf', 'RLHF', [-9.6, -6.4, 0], 1, 'data', { term: 'rlhf', glyph: 'loop', sub: tr('винагорода = оцінка людей') }),
      n('dl', 'Deep RL', [-8.6, 7.4, 0], 1.1, 'attn', { term: 'dl', child: 'dl', glyph: 'stack', sub: tr('політика — нейромережа') }),
    ],
    edges: [e('policy', 'env', 'flow', tr('дія'), [0, 5, 0]), e('env', 'policy', 'flow', tr('новий стан'), [0, -2.6, 0]), e('env', 'reward', 'flow'), e('reward', 'policy', 'flow'), e('rlhf', 'policy', 'uses'), e('dl', 'policy', 'uses')],
  },
  {
    id: 'diffusion', title: 'Diffusion Models', term: 'diffusion', custom: 'diffusion',
    text: tr('Навчання: до картинки додають шум і вчать мережу його передбачати. Генерація: починають із чистого шуму та **прибирають його крок за кроком**. Кадри нижче рахує формула змішування; роль мережі тут виконує відомий оригінал — це симуляція.'),
    nodes: [
      n('net', 'Denoiser', [0, -6, 0], 1.5, 'attn', { term: 'nn', child: 'nn', glyph: 'net', sub: tr('U-Net або DiT, той самий на кожному кроці') }),
      n('text', tr('Текстовий промпт'), [-8, -6, 0], 1, 'data', { term: 'embeddings', glyph: 'chain', sub: tr('керує через cross-attention') }),
    ],
    edges: [e('text', 'net', 'flow')],
  },
  {
    id: 'agent', title: 'AI Agent', term: 'agent',
    text: tr('LLM у циклі: **думка → дія → спостереження**. Модель нічого не виконує сама: вона описує виклик, а код навколо неї запускає інструмент і повертає результат у контекст.'),
    nodes: [
      n('goal', tr('Мета'), [-10.4, 0, 0], 1, 'data', { term: 'prompt', glyph: 'orb' }),
      n('llm', 'LLM', [-3.4, 0, 0], 2.1, 'data', { term: 'llm', child: 'llm', glyph: 'chain', sub: tr('вирішує, що далі') }),
      n('plan', tr('План'), [-3.4, 6.4, 0], 1, 'attn', { term: 'planner', glyph: 'chain' }),
      n('memory', tr('Пам’ять'), [-3.4, -6.4, 0], 1, 'warn', { term: 'agent-memory', glyph: 'grid' }),
      n('call', 'Function Calling', [3.4, 3, 0], 1.1, 'attn', { term: 'function-calling', glyph: 'cube', sub: tr('JSON-запит') }),
      n('tools', 'Tools', [9, 0, 0], 1.6, 'learn', { term: 'tools', glyph: 'cube', sub: tr('код, API, браузер') }),
      n('obs', tr('Спостереження'), [3.4, -3, 0], 1.1, 'learn', { term: 'tool-results', glyph: 'bars', sub: tr('результат у контекст') }),
      n('agentic', 'Agentic AI', [9.4, -7.2, 0], 1.1, 'learn', { term: 'agentic', child: 'agentic', glyph: 'net', sub: tr('багато агентів') }),
    ],
    edges: [e('goal', 'llm', 'flow'), e('plan', 'llm', 'uses'), e('memory', 'llm', 'uses'), e('llm', 'call', 'flow'), e('call', 'tools', 'flow'), e('tools', 'obs', 'flow'), e('obs', 'llm', 'flow'), e('tools', 'agentic', 'contains')],
  },
  {
    id: 'agentic', title: 'Agentic AI', term: 'agentic',
    text: tr('Система, де моделі отримують **мету, а не інструкцію**, і самі розкладають її на роботу. Зазвичай є оркестратор, спеціалізовані агенти з окремими контекстами, межі повноважень і людина на незворотних рішеннях.'),
    nodes: [
      n('orch', 'Orchestrator', [0, 1.6, 0], 1.9, 'attn', { term: 'orchestrator', glyph: 'net', sub: tr('розподіляє роботу') }),
      n('human', tr('Людина'), [0, 8, 0], 1, 'warn', { term: 'hitl', glyph: 'orb', sub: tr('схвалює ризиковане') }),
      n('a1', tr('Агент-дослідник'), [-8.6, -2.8, 0], 1.4, 'learn', { term: 'multi-agent', child: 'agent', glyph: 'cube', sub: tr('власний контекст') }),
      n('a2', tr('Агент-розробник'), [0, -5.6, 0], 1.4, 'learn', { term: 'multi-agent', child: 'agent', glyph: 'cube' }),
      n('a3', tr('Агент-рецензент'), [8.6, -2.8, 0], 1.4, 'learn', { term: 'multi-agent', child: 'agent', glyph: 'cube' }),
      n('guard', 'Guardrails', [9.2, 5.4, 0], 1, 'err', { term: 'guardrails', glyph: 'loop', sub: tr('межі дій') }),
      n('mcp', 'MCP', [-9.2, 5.4, 0], 1, 'data', { term: 'mcp', glyph: 'cube', sub: tr('спільний доступ до інструментів') }),
    ],
    edges: [e('human', 'orch', 'flow'), e('orch', 'a1', 'flow'), e('orch', 'a2', 'flow'), e('orch', 'a3', 'flow'), e('a2', 'a3', 'uses', tr('на перевірку')), e('a1', 'a2', 'uses', tr('знахідки')), e('guard', 'orch', 'uses'), e('mcp', 'orch', 'uses')],
  },
];

export const LEVEL_BY_ID: Record<string, Level> = Object.fromEntries(LEVELS.map((l) => [l.id, l]));

/** Маршрут занурення: AI → … → Matrix Multiplication */
export const DIVE = ['ai', 'ml', 'dl', 'llm', 'transformer', 'attention', 'qkv', 'matmul'];
