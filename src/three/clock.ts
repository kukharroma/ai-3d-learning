/** Глобальний час анімації: враховує швидкість відтворення та prefers-reduced-motion. */
export const anim = { t: 0, dt: 0 };
export const REDUCED = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function tickClock(delta: number, speed: number) {
  anim.dt = REDUCED ? 0 : Math.min(delta, 0.05) * speed;
  anim.t += anim.dt;
}

/** Плавне наближення, незалежне від частоти кадрів. */
export const damp = (a: number, b: number, lambda: number, dt: number) => b + (a - b) * Math.exp(-lambda * dt);
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
