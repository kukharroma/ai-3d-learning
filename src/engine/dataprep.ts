import { LANG, tr } from '../i18n/index.ts';

/** Підготовка даних: справжні прості фільтри, дедуплікація за шинглами та пакування в блоки. */
export interface RawDoc { id: number; source: string; text: string }
const RAW_UK = [
  [ 'веб', '<p>Небо блакитне, бо повітря <b>сильніше розсіює</b> короткі хвилі світла.</p><script>track()</script>' ],
  [ 'форум', 'КУПУЙ ЗАРАЗ!!! ЗНИЖКА 90%!!! ТІЛЬКИ СЬОГОДНІ!!!' ],
  [ 'книга', 'Гравітація притягує тіла одне до одного. Що більша маса, то сильніше притягання.' ],
  [ 'веб', 'Небо блакитне, бо повітря сильніше розсіює короткі хвилі світла. Поділитися' ],
  [ 'форум', 'Пишіть мені на olena.demo@example.com або телефонуйте +380 44 123 45 67, розкажу про сервер.' ],
  [ 'веб', 'ок' ],
  [ 'код', 'public int sum(int a, int b) { return a + b; } // додає два числа' ],
  [ 'веб', 'Click here to subscribe to our newsletter and get daily updates about our products.' ],
  [ 'книга', 'Гравітація притягує тіла одне до одного. Чим більша маса, тим сильніше притягання.' ],
  [ 'вікі', 'Хлорофіл поглинає червоне та синє світло, а зелене відбиває. Тому листя зелене.' ],
  [ 'веб', '<div class="ad">Реклама</div> Транзакція об’єднує кілька змін у базі: виконуються або всі, або жодна.' ],
  [ 'вікі', 'Хлорофіл поглинає червоне та синє світло, а зелене відбиває. Тому листя зелене.' ],
  [ 'форум', 'Індекс прискорює пошук у таблиці, але сповільнює запис, бо його теж треба оновлювати.' ],
  [ 'веб', '%%%### $$$ 000 111 ==== >>>> |||| ~~~~ 7788 %%%' ],
];
/** Ті самі випадки англійською: на тих самих місцях стоять сміття, копії та чужа мова. */
const RAW_EN = [
  [ 'web', '<p>The sky is blue because air <b>scatters short waves</b> of light more strongly.</p><script>track()</script>' ],
  [ 'forum', 'BUY NOW!!! 90% OFF!!! TODAY ONLY!!! LIMITED DEAL!!!' ],
  [ 'book', 'Gravity pulls bodies towards each other. The greater the mass, the stronger the attraction.' ],
  [ 'web', 'The sky is blue because air scatters short waves of light more strongly. Share' ],
  [ 'forum', 'Write to me at olena.demo@example.com or call +380 44 123 45 67, I will tell you about the server.' ],
  [ 'web', 'ok' ],
  [ 'code', 'public int sum(int a, int b) { return a + b; } // adds two numbers' ],
  [ 'web', 'Натисніть тут, щоб підписатися на нашу розсилку та щодня отримувати новини про товари.' ],
  [ 'book', 'Gravity pulls bodies towards each other. The larger the mass, the stronger the attraction.' ],
  [ 'wiki', 'Chlorophyll absorbs red and blue light and reflects green light. That is why leaves are green.' ],
  [ 'web', '<div class="ad">Advertisement</div> A transaction groups several database changes: either all of them happen or none.' ],
  [ 'wiki', 'Chlorophyll absorbs red and blue light and reflects green light. That is why leaves are green.' ],
  [ 'forum', 'An index speeds up search in a table but slows down writes, because it has to be updated too.' ],
  [ 'web', '%%%### $$$ 000 111 ==== >>>> |||| ~~~~ 7788 %%%' ],
];
export const RAW_DOCS: RawDoc[] = (LANG === 'en' ? RAW_EN : RAW_UK).map(([source, text], id) => ({ id, source, text }));

export interface CleanRules { html: boolean; length: boolean; spam: boolean; language: boolean; pii: boolean }
export const ALL_RULES: CleanRules = { html: true, length: true, spam: true, language: true, pii: true };
export interface CleanDoc extends RawDoc { clean: string; dropped: string | null; edits: string[] }

/** Літери мови, яку залишаємо: для навчального набору досить перевірити абетку */
const OWN = LANG === 'en' ? /[a-z]/i : /[а-яґєії]/i;
const letters = (s: string) => s.match(/\p{L}/gu) ?? [];
export function cleanDoc(d: RawDoc, r: CleanRules): CleanDoc {
  let t = d.text;
  const edits: string[] = [];
  if (r.html && /<[^>]+>/.test(t)) {
    t = t.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<div class="ad">[\s\S]*?<\/div>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    edits.push(tr('прибрано розмітку'));
  }
  if (r.pii) {
    const m = t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[EMAIL]').replace(/\+?\d[\d ()-]{8,}\d/g, '[PHONE]');
    if (m !== t) { t = m; edits.push(tr('замасковано персональні дані')); }
  }
  const ls = letters(t), caps = ls.filter((c) => c !== c.toLowerCase()).length, code = (d.source === 'код' || d.source === 'code');
  let dropped: string | null = null;
  if (r.length && t.length < 25) dropped = tr('закороткий');
  else if (r.spam && (ls.length < t.length * 0.4 || caps > ls.length * 0.6)) dropped = tr('спам або шум');
  else if (r.language && !code && ls.filter((c) => OWN.test(c)).length < ls.length * 0.5) dropped = tr('інша мова');
  return { ...d, clean: t, dropped, edits };
}

export function shingles(text: string, k = 5): Set<string> {
  const t = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), out = new Set<string>();
  for (let i = 0; i + k <= t.length; i++) out.add(t.slice(i, i + k));
  return out;
}
export function jaccard(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / Math.max(1, a.size + b.size - n);
}
/** Лишаємо перший документ із кожної групи схожих. */
export function deduplicate<T extends { id: number }>(docs: T[], text: (d: T) => string, threshold: number): { kept: T[]; pairs: { a: T; b: T; sim: number; removed: boolean }[] } {
  const sh = docs.map((d) => shingles(text(d))), kept: number[] = [], pairs: { a: T; b: T; sim: number; removed: boolean }[] = [];
  docs.forEach((d, i) => {
    let copy = false;
    for (const j of kept) { const sim = jaccard(sh[i], sh[j]); if (sim >= 0.2) pairs.push({ a: docs[j], b: d, sim, removed: sim >= threshold }); if (sim >= threshold) copy = true; }
    if (!copy) kept.push(i);
  });
  return { kept: kept.map((i) => docs[i]), pairs: pairs.sort((x, y) => y.sim - x.sim) };
}

/** Пакування: тексти склеюють через <eos> і ріжуть на блоки. Без нього кожен текст доповнюють <pad>. */
export function packBlocks(docs: number[][], block: number, eos: number, pad: number, pack: boolean): { blocks: number[][]; waste: number } {
  const blocks: number[][] = [];
  if (pack) {
    const all = docs.flatMap((d) => [...d, eos]);
    for (let i = 0; i < all.length; i += block) blocks.push(all.slice(i, i + block));
  } else for (const d of docs) { const s = [...d, eos]; for (let i = 0; i < s.length; i += block) blocks.push(s.slice(i, i + block)); }
  for (const b of blocks) while (b.length < block) b.push(pad);
  const total = blocks.length * block, padN = blocks.flat().filter((x) => x === pad).length;
  return { blocks, waste: padN / Math.max(1, total) };
}
