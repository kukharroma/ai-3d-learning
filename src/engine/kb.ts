import { LANG } from '../i18n/lang.ts';
import { DOCS_EN } from './data/kb.en.ts';
import { DOCS_UK } from './data/kb.uk.ts';

/** База знань вигаданого інтернет-магазину «Крамниця» для сцени RAG. */
export interface KbDoc { id: string; title: string; tags: string[]; text: string }

export const DOCS: KbDoc[] = LANG === 'en' ? DOCS_EN : DOCS_UK;
