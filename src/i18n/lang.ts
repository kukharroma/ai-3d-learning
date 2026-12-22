/** Мова інтерфейсу. Фіксується під час завантаження сторінки: перемикання перезавантажує її та повертає на те саме місце. */
export type Lang = 'uk' | 'en';
export const LANG_KEY = 'inside-ai-lang';

function detect(): Lang {
  // Скрипти й тести в Node: APP_LANG=en
  if (typeof window === 'undefined') return globalThis.process?.env.APP_LANG === 'en' ? 'en' : 'uk';
  const ok = (x: string | null): x is Lang => x === 'uk' || x === 'en';
  const url = new URLSearchParams(location.search).get('lang');
  if (ok(url)) return url;
  try { const saved = localStorage.getItem(LANG_KEY); if (ok(saved)) return saved; } catch { /* сховище вимкнено */ }
  // Перший візит: українська, якщо вона є серед мов браузера або годинник київський
  const kyiv = /^Europe\/(Kyiv|Kiev|Uzhgorod|Zaporozhye)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
  return kyiv || navigator.languages.some((l) => l.toLowerCase().startsWith('uk')) ? 'uk' : 'en';
}

export const LANG: Lang = detect();
