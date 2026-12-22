import { LANG } from '../i18n/lang.ts';
import { CORPUS_EN } from './data/corpus.en.ts';
import { CORPUS_UK } from './data/corpus.uk.ts';

/**
 * Навчальний корпус міні-GPT.
 * Кожна тема: кілька формулювань питання × кілька варіантів відповіді.
 * Варіативність відповідей навмисна: саме вона створює «розвилки»,
 * на яких видно справжній розподіл імовірностей.
 */
export interface Topic { q: string[]; a: string[] }

export const CORPUS: Topic[] = LANG === 'en' ? CORPUS_EN : CORPUS_UK;

/** Спецтокени chat-шаблону. Порядок = перші ID словника. */
export const SPECIAL = ['<pad>', '<bos>', '<eos>', '<user>', '<assistant>', '<unk>'] as const;
