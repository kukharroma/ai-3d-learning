/** Читає таблиці cmap шрифтів і записує, які символи в них є. Без цього рушій 3D-тексту шукав би відсутні символи на CDN. */
import { readFileSync, writeFileSync } from 'node:fs';

function codepoints(file: string): Set<number> {
  const b = readFileSync(new URL(`../public/fonts/${file}`, import.meta.url)), out = new Set<number>();
  let cmap = 0;
  for (let i = 0; i < b.readUInt16BE(4); i++) if (b.toString('latin1', 12 + i * 16, 16 + i * 16) === 'cmap') cmap = b.readUInt32BE(12 + i * 16 + 8);
  for (let i = 0; i < b.readUInt16BE(cmap + 2); i++) {
    const t = cmap + b.readUInt32BE(cmap + 8 + i * 8), format = b.readUInt16BE(t);
    if (format === 12) for (let g = 0; g < b.readUInt32BE(t + 12); g++) {
      const p = t + 16 + g * 12;
      for (let c = b.readUInt32BE(p); c <= b.readUInt32BE(p + 4); c++) out.add(c);
    }
    if (format === 4) {
      const n = b.readUInt16BE(t + 6) / 2;
      for (let s = 0; s < n; s++) {
        const end = b.readUInt16BE(t + 14 + s * 2), start = b.readUInt16BE(t + 16 + n * 2 + s * 2), delta = b.readInt16BE(t + 16 + n * 4 + s * 2), at = t + 16 + n * 6 + s * 2, ro = b.readUInt16BE(at);
        for (let c = start; c <= end && c < 0xffff; c++) if (ro ? b.readUInt16BE(at + ro + (c - start) * 2) : (c + delta) & 0xffff) out.add(c);
      }
    }
  }
  return out;
}
function ranges(set: Set<number>): number[] {
  const s = [...set].filter((c) => c >= 32).sort((a, b) => a - b), out: number[] = [];
  for (let i = 0; i < s.length; i++) { let j = i; while (s[j + 1] === s[j] + 1) j++; out.push(s[i], s[j]); i = j; }
  return out;
}
const table = (f: string) => `[${ranges(codepoints(f)).join(',')}]`;
writeFileSync(new URL('../src/three/glyphs.ts', import.meta.url), `/** Згенеровано scripts/build-glyphs.ts: діапазони символів, що є у шрифтах public/fonts. */
const SANS = ${table('Inter_500Medium.ttf')};
const MONO = ${table('JetBrainsMono_500Medium.ttf')};

const has = (r: number[], c: number) => {
  let lo = 0, hi = r.length / 2 - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (c < r[m * 2]) hi = m - 1; else if (c > r[m * 2 + 1]) lo = m + 1; else return true; }
  return false;
};
/** Замінює символи, яких немає у шрифті, щоб текст не довантажував шрифти з мережі. */
export const localText = (text: string, mono = false) =>
  Array.from(text, (ch) => (ch === '\\n' || has(mono ? MONO : SANS, ch.codePointAt(0)!) ? ch : ch === '⏎' ? '↵' : ch === '\\uFE0F' ? '' : '□')).join('');
/** Символи на кшталт ∇ є лише в моноширинному шрифті: тоді весь напис малюємо ним. */
export const needsMono = (text: string) => Array.from(text).some((ch) => !has(SANS, ch.codePointAt(0)!) && has(MONO, ch.codePointAt(0)!));
`);
