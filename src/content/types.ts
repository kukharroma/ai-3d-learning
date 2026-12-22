export type Level = 'beginner' | 'engineer' | 'deep';

/** Текст для трьох рівнів деталізації. */
export interface Leveled { beginner: string; engineer: string; deep: string }

/**
 * Стаття бази знань. Рядки підтримують легку розмітку:
 * **жирний**, `код`, $inline KaTeX$, порожній рядок = новий абзац, рядок із «- » = пункт списку.
 */
export interface Article {
  id: string;
  what: Leveled;                              // Що це таке?
  why: string;                                // Навіщо це потрібно?
  how: Leveled;                               // Як це працює?
  io: { in: string; out: string };            // Вхідні та вихідні дані
  related: { id: string; how: string }[];     // Зв’язки: 3–5, лише id з registry.ts
  example: string;                            // Простий приклад
  formula?: { tex: string; note: string };    // KaTeX (display) + розшифровка символів
  code: { lang: 'java' | 'python'; src: string };
  analogy: string;                            // Аналогія з Backend Engineering
  without: string;                            // Що станеться, якщо прибрати?
}
