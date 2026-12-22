import type { Article } from './types';

const modules = import.meta.glob<{ ARTICLES: Article[] }>('./articles/*.ts', { eager: true });
export const ARTICLES: Record<string, Article> = Object.fromEntries(Object.values(modules).flatMap((m) => m.ARTICLES).map((a) => [a.id, a]));
