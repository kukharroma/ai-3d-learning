/** Покрокові екскурсії кожної сцени Explore. */
import { tr } from '../i18n/index.ts';
import type { SceneId } from '../content/registry';
import type { Anchor } from '../three/camera';
import { BEATS } from './agents/scenario';
import { beatAnchor } from './agents/layout';
import { DIVE } from './atlas/levels';

export interface Step { title: string; text: string; term?: string; path?: string[]; anchor?: Anchor }

const s = (title: string, text: string, term?: string): Step => ({ title, text, term });

export const STEPS: Record<SceneId, Step[]> = {
  atlas: [
    [tr('Карта AI'), tr('Усе поле з висоти. Натисни «Відтворити», щоб зануритись від загального поняття до одного множення чисел.')],
    ['Machine Learning', tr('Програму замінюють дані, модель і функція втрат. Цикл підганяє параметри.')],
    ['Deep Learning', tr('Модель стає глибокою мережею, яка сама вивчає ознаки.')],
    ['LLM', tr('Глибока мережа, навчена передбачати наступний токен тексту.')],
    ['Transformer', tr('Один шар LLM: обмін між токенами та обробка кожного токена.')],
    ['Attention', tr('Матриця показує, з яких токенів кожен токен бере інформацію.')],
    ['QKV', tr('Звідки беруться запит, ключ і значення: три навчені матриці.')],
    ['Matrix Multiplication', tr('Дно: рядок на стовпець. Саме це виконує GPU мільярди разів.')],
  ].map(([title, text], i) => ({ title, text, path: DIVE.slice(0, i + 1) })),
  llm: [
    s('User Prompt', tr('Текст запиту загортають у chat-шаблон зі службовими токенами.'), 'prompt'),
    s('Tokenization', tr('BPE розбиває текст на шматки зі словника.'), 'tokenization'),
    s('Token IDs', tr('Кожен токен стає номером рядка в таблиці ембедингів.'), 'token-ids'),
    s('Embeddings', tr('Номер замінюють вектором із 96 чисел.'), 'embeddings'),
    s('Positional Information', tr('RoPE обертає пари координат на кут, що залежить від позиції.'), 'positional'),
    s('RMSNorm', tr('Перед кожним блоком вектори приводять до спільного масштабу.'), 'norm'),
    s('Query, Key, Value', tr('Три навчені матриці роблять із вектора запит, ключ і значення.'), 'qkv'),
    s('Attention Matrix', tr('Q порівнюють з усіма K. Softmax перетворює оцінки на ваги уваги.'), 'attention-matrix'),
    s('Multi-Head Attention', tr('Чотири голови дивляться на текст по-різному, W_O зводить їх разом.'), 'multi-head'),
    s('Residual Connections', tr('Результат додається до входу. Магістраль проходить крізь усі шари.'), 'residual'),
    s('Feed Forward Network', tr('Кожен токен окремо проходить через розширення до 192 і назад.'), 'ffn'),
    s('Transformer Layers × 4', tr('Той самий блок із власними вагами повторюється чотири рази.'), 'transformer-layer'),
    s('Hidden States', tr('Останній вектор містить усе потрібне, щоб передбачити наступний токен.'), 'hidden-states'),
    s('Output Logits', tr('Порівняння з кожним із 768 токенів словника дає 768 оцінок.'), 'logits'),
    s(tr('Softmax і вибір'), tr('Оцінки стають імовірностями, з яких беруть один токен.'), 'softmax'),
  ],
  generate: [
    s('Prefill', tr('Весь промпт проходить через мережу паралельно й заповнює KV cache.'), 'kv-cache'),
    s('Decode', tr('Кожен новий токен проходить сам, а ключі й значення попередніх бере з кешу.'), 'autoregressive'),
  ],
  training: [
    s('Data Collection', tr('Сирі тексти з різних джерел: корисне, сміття та копії разом.'), 'data-collection'),
    s('Data Cleaning', tr('Фільтри прибирають розмітку, спам, чужі мови та персональні дані.'), 'data-cleaning'),
    s('Deduplication', tr('Майже однакові документи знаходять за перетином шинглів.'), 'deduplication'),
    s('Dataset Preparation', tr('Тексти змішують, ділять на train і validation, пакують у блоки однакової довжини.'), 'dataset-prep'),
    s('Tokenizer Training', tr('BPE щоразу зливає найчастішу пару сусідніх символів.'), 'tokenizer-training'),
    s('Parameter Initialization', tr('Ваги починають із випадкових чисел правильного масштабу.'), 'param-init'),
    s('Pre-training', tr('Модель вчиться передбачати наступний токен. Графік — справжній журнал міні-GPT.'), 'pre-training'),
    s('Forward Propagation', tr('Прямий прохід дає передбачення.'), 'forward'),
    s('Loss Function', tr('Cross-entropy вимірює, наскільки модель здивована правильною відповіддю.'), 'loss'),
    s('Backpropagation', tr('Правило ланцюга рахує внесок кожної ваги в помилку.'), 'backprop'),
    s('Gradient Descent', tr('Ваги роблять крок проти градієнта.'), 'gradient-descent'),
    s('AdamW', tr('Оптимізатор підбирає крок для кожної ваги окремо.'), 'adamw'),
    s('SFT', tr('На прикладах діалогів модель вчиться відповідати, а не продовжувати текст.'), 'sft'),
    s('RLHF', tr('Reward model оцінює відповіді, а RL підсилює кращі.'), 'rlhf'),
    s('DPO', tr('Те саме без reward model: прямо з пар «краща — гірша».'), 'dpo'),
    s('Evaluation', tr('Якість міряють на даних, яких модель не бачила.'), 'evaluation'),
    s('Quantization', tr('Ваги зберігають у меншій кількості бітів. Тут можна стиснути справжню міні-GPT.'), 'quantization'),
    s('Deployment', tr('Модель стає сервісом: ваги, рушій інференсу, черга, моніторинг.'), 'deployment'),
    s('Inference', tr('Ваги заморожено. Лише прямий прохід, без градієнтів.'), 'inference'),
  ],
  context: [
    s(tr('Порожнє вікно'), tr('Шкала — це ліміт токенів на один виклик. Вхід і вихід ділять його між собою.'), 'context-window'),
    s('System Prompt', tr('Правила застосунку йдуть першими й залишаються на кожному ході.'), 'system-prompt'),
    s('Developer Instructions', tr('Опис інструментів і формату відповіді теж займає місце.'), 'developer-instructions'),
    s('User Message', tr('Перше запитання користувача.'), 'user-messages'),
    s('Assistant Message', tr('Відповідь моделі стає частиною історії наступного запиту.'), 'assistant-messages'),
    s('Conversation History', tr('Модель не має стану: клієнт щоразу надсилає всю розмову.'), 'history'),
    s('Retrieved Documents', tr('RAG додає знайдені фрагменти.'), 'retrieved-docs'),
    s('Tool Results', tr('Великий лог тестів займає більше, ніж уся розмова.'), 'tool-results'),
    s(tr('Переповнення'), tr('Ще один файл — і бюджет вичерпано. Обери стратегію в панелі ліворуч.'), 'truncation'),
    s('Compaction', tr('Старі ходи замінює короткий підсумок. Деталі зникають, суть лишається.'), 'compaction'),
    s('Long-term Memory', tr('Важливе записують у зовнішнє сховище й повертають у контекст за потреби.'), 'long-term-memory'),
  ],
  rag: [
    s(tr('Документи'), tr('База знань вигаданого магазину: дванадцять документів.'), 'rag'),
    s('Chunking', tr('Документи ділять на фрагменти з перекриттям.'), 'chunking'),
    s('Embedding Model', tr('Кожен фрагмент стає вектором із 32 чисел.'), 'embedding-model'),
    s('Vector Space', tr('Близькі за змістом тексти лежать поруч. Мапа зберігає сусідство точок, а не точні відстані.'), 'vector-space'),
    s('Indexing', tr('IVF ділить простір на комірки, щоб не порівнювати запит з усім підряд.'), 'indexing'),
    s(tr('Запит стає вектором'), tr('Та сама модель кодує запит. Його точка з’являється в тому самому просторі.'), 'semantic-search'),
    s('Cosine Similarity', tr('Подібність — це косинус кута між векторами.'), 'cosine'),
    s('Retrieval', tr('З найближчих комірок беруть Top-K фрагментів.'), 'retrieval'),
    s('Reranking', tr('Точніша й дорожча модель переставляє кандидатів.'), 'reranking'),
    s('Context Augmentation', tr('Найкращі фрагменти вставляють у промпт разом із запитанням.'), 'augmentation'),
    s('Response Generation', tr('Відповідь спирається на знайдене й посилається на джерело.'), 'rag-generation'),
  ],
  agents: BEATS.filter((b) => b.when !== 'rejected').map((b) => ({ title: b.title, text: b.text, term: b.term, anchor: beatAnchor(b.when === 'approved' ? [...b.path, 'llm', 'human'] : b.path) })),
  hardware: [
    s('CPU', tr('Кілька потужних ядер: керують, готують дані, запускають роботу на GPU.'), 'cpu'),
    s('RAM', tr('Сюди ваги потрапляють з диска, перш ніж поїхати на GPU.'), 'ram'),
    s('GPU', tr('Тисячі простих обчислювальних блоків працюють синхронно.'), 'gpu'),
    s('VRAM', tr('Швидка пам’ять поруч із кристалом. Її обсяг і пропускна здатність обмежують LLM.'), 'vram'),
    s('CUDA', tr('Програмна платформа, через яку фреймворк запускає ядра обчислень на GPU NVIDIA.'), 'cuda'),
    s('Matrix Multiplication', tr('Одна операція, заради якої все це будують.'), 'matmul'),
    s('Tensor Cores', tr('Блоки, що множать маленькі матриці за один крок.'), 'tensor-cores'),
    s('Data Parallelism', tr('Кожна GPU має копію моделі та власну частину batch.'), 'data-parallel'),
    s('Tensor Parallelism', tr('Кожну матрицю розрізано між GPU.'), 'tensor-parallel'),
    s('Model Sharding', tr('Різні шари живуть на різних GPU.'), 'model-sharding'),
    s('Batching', tr('Сервер змішує запити різних користувачів в одному кроці генерації.'), 'batching'),
    s(tr('Формати чисел'), tr('Менше бітів — менше пам’яті. Калькулятор показує, що куди влізе.'), 'number-formats'),
  ],
};
