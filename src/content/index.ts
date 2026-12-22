import { LANG } from '../i18n/lang';
import type { Article } from './types';

// Завантажуються статті лише вибраної мови
type Module = { ARTICLES: Article[] };
const files = LANG === 'en' ? import.meta.glob<Module>('./articles/en/*.ts') : import.meta.glob<Module>('./articles/*.ts');
const modules = await Promise.all(Object.values(files).map((load) => load()));
export const ARTICLES: Record<string, Article> = Object.fromEntries(modules.flatMap((m) => m.ARTICLES).map((a) => [a.id, a]));
