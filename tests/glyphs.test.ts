import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EN, GLOSS } from '../src/i18n/en';
import { localText, needsMono } from '../src/three/glyphs';

describe('шрифти 3D-тексту', () => {
  it('відсутні символи замінюються локально', () => {
    expect(localText('Ґанок їжака: ½ → ₂')).toBe('Ґанок їжака: ½ → ₂');
    expect(localText('кіт 😀 你', true)).toBe('кіт □ □');
    expect(localText('·a⏎', true)).toBe('·a↵');
  });
  it('у сценах немає символів, яких бракує шрифту', () => {
    const root = new URL('../src/scenes/', import.meta.url), bad: string[] = [];
    for (const f of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      if (!/World\.tsx$|custom\.tsx$|scenario\.ts$|levels\.ts$|layout\.ts$/.test(f)) continue;
      const code = readFileSync(new URL(f, root), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*text: '.*$/gm, ''); // text — опис для HTML-панелі
      for (const ch of new Set(code)) if (ch > '\u007f' && localText(ch, needsMono(ch)) !== ch) bad.push(`${f}: ${ch}`);
    }
    expect(bad).toEqual([]);
  });
  it('англійські написи теж мають усі символи', () => {
    const chars = [...new Set(Object.values({ ...EN, ...GLOSS }).join(''))].filter((ch) => ch > '\u007f');
    expect(chars.filter((ch) => localText(ch, needsMono(ch)) !== ch)).toEqual([]);
  });
});
