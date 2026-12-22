/** Іграшкова поверхня втрат і перегони оптимізаторів. Функція вигадана, але кроки рахуються за справжніми формулами. */
export type OptName = 'sgd' | 'momentum' | 'adamw';
export const LAND_R = 3.2;

/** Вигнутий яр із пологим дном, локальною ямою та стрімкими стінами. */
export function landscape(x: number, y: number): number {
  const v = y - 0.5 * Math.sin(1.1 * x);
  return 0.09 * x * x + 0.24 * (1 - Math.cos(2.3 * x)) + 0.85 * v * v;
}
export function landscapeGrad(x: number, y: number): [number, number] {
  const v = y - 0.5 * Math.sin(1.1 * x);
  return [0.18 * x + 0.552 * Math.sin(2.3 * x) - 1.7 * v * 0.55 * Math.cos(1.1 * x), 1.7 * v];
}

export interface PathPoint { x: number; y: number; loss: number }
/** Траєкторія спуску з точки start. Вихід за межі карти вважаємо розбіжністю. */
export function descend(opt: OptName, start: [number, number], lr: number, steps: number): { path: PathPoint[]; diverged: boolean } {
  let [x, y] = start;
  const m = [0, 0], v = [0, 0], path: PathPoint[] = [{ x, y, loss: landscape(x, y) }];
  for (let t = 1; t <= steps; t++) {
    const g = landscapeGrad(x, y);
    const d = g.map((gi, i) => {
      if (opt === 'sgd') return gi;
      if (opt === 'momentum') return (m[i] = 0.9 * m[i] + gi);
      m[i] = 0.9 * m[i] + 0.1 * gi;
      v[i] = 0.999 * v[i] + 0.001 * gi * gi;
      return m[i] / (1 - 0.9 ** t) / (Math.sqrt(v[i] / (1 - 0.999 ** t)) + 1e-8);
    });
    x -= lr * d[0]; y -= lr * d[1];
    if (!Number.isFinite(x + y) || Math.abs(x) > LAND_R * 1.6 || Math.abs(y) > LAND_R * 1.6) return { path, diverged: true };
    path.push({ x, y, loss: landscape(x, y) });
  }
  return { path, diverged: false };
}
