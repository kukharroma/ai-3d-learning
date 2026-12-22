/** Навігація сценами, програвач кроків і кнопки камери. */
import { tr } from '../i18n/index.ts';
import { useCallback, useEffect } from 'react';
import { STEPS } from '../scenes/steps';
import { useRun } from '../store/run';
import { SCENES, useApp } from '../store/app';
import { useTransport } from '../store/transport';
import { orbitBy, panBy, zoomBy } from '../three/camera';
import { resetCamera } from '../three/director';
import { Button, cx, Icon, IconButton, ICONS, Rich, Segmented, useInset, usePanels } from './kit';

export function SceneRail() {
  const { explore, setScene } = useApp();
  return (
    <nav aria-label={tr("Сцени")} className="group panel pointer-events-auto absolute top-[68px] left-3 z-10 w-12 overflow-hidden p-1 transition-[width] duration-200 hover:w-60 focus-within:w-60">
      <ul className="space-y-0.5">
        {SCENES.map((s, i) => (
          <li key={s.id}>
            <button type="button" onClick={() => setScene(s.id)} aria-current={explore.scene === s.id ? 'page' : undefined} aria-label={s.title}
              className={cx('flex h-10 w-[230px] items-center gap-3 rounded-[10px] text-left transition-colors', explore.scene === s.id ? 'bg-white/12 text-ink' : 'text-dim hover:bg-fill hover:text-ink')}>
              <span className="num w-10 shrink-0 text-center text-sm font-medium">{i + 1}</span>
              <span className="min-w-0 leading-tight opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"><span className="block truncate text-[13px] font-medium">{s.title}</span><span className="block truncate text-xs text-dim">{s.sub}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function CameraPad() {
  const { flat, insets, mode } = useApp();
  const right = Math.max(12, insets.right - 4), above = mode === 'journey' || innerWidth - right < 860;
  return (
    <div role="group" aria-label={tr("Камера")} className="panel pointer-events-auto absolute flex flex-col p-1 transition-[right] duration-300 max-[820px]:flex-row" style={{ right, bottom: above ? Math.max(insets.bottom, insets.sheet) + 4 : 12 }}>
      <IconButton icon="plus" label={tr("Наблизити (+)")} onClick={() => zoomBy(0.7)} />
      <IconButton icon="minus" label={tr("Віддалити (−)")} onClick={() => zoomBy(1.4)} />
      <IconButton icon="turnL" label={tr("Повернути ліворуч (Q)")} disabled={flat} onClick={() => orbitBy(0.5, 0)} />
      <IconButton icon="turnR" label={tr("Повернути праворуч (E)")} disabled={flat} onClick={() => orbitBy(-0.5, 0)} />
      <IconButton icon="reset" label={tr("Скинути камеру (R)")} onClick={resetCamera} />
    </div>
  );
}

const SPEEDS = [0.5, 1, 2, 4];
export function SpeedControl() {
  const { speed, set } = useApp();
  return <Segmented small label={tr("Швидкість анімації")} value={speed} onChange={(v) => set({ speed: v })} options={SPEEDS.map((v) => ({ value: v, label: `${v}×` }))} />;
}

/** Програвач кроків поточної сцени Explore. */
export function PlaybackBar() {
  const { explore, playing, speed, set, setStep, select, insets } = useApp();
  const custom = useTransport((s) => s.custom);
  const genSteps = useRun((s) => s.run?.steps.length ?? 0);
  const ref = useInset<HTMLElement>('bottom', 8);
  const { scene } = explore;
  const steps = STEPS[scene];
  const total = scene === 'generate' ? genSteps : steps.length;
  const step = Math.min(explore.steps[scene] ?? 0, Math.max(0, total - 1));
  const def = scene === 'generate' ? steps[Math.min(step, steps.length - 1)] : steps[step];

  // Відкрита стаття йде за кроком; вибраний у сцені компонент, навпаки, пересуває крок
  const go = useCallback((i: number) => {
    const next = Math.max(0, Math.min(total - 1, i)), term = scene === 'atlas' || scene === 'generate' ? undefined : steps[next]?.term;
    setStep(scene, next);
    if (term && useApp.getState().explore.selected) select(term);
  }, [scene, steps, total, setStep, select]);
  useEffect(() => {
    if (scene === 'atlas' || scene === 'generate' || scene === 'agents' || !explore.selected) return;
    const i = steps.findIndex((x) => x.term === explore.selected), now = useApp.getState().explore.steps[scene] ?? 0;
    if (i >= 0 && steps[now]?.term !== explore.selected) setStep(scene, i);
  }, [explore.selected, scene, steps, setStep]);
  useEffect(() => {
    if (!playing || custom) return;
    if (step >= total - 1) { set({ playing: false }); return; }
    const t = setTimeout(() => go(step + 1), (scene === 'generate' ? 1400 : 1600 + (def?.text.length ?? 0) * 34) / speed);
    return () => clearTimeout(t);
  }, [playing, step, total, speed, scene, custom, def, set, go]);

  if (!custom && !def) return null;
  const t = custom ?? {
    title: def.title, text: def.text, playing, nextLabel: tr('Наступний крок'),
    toggle: () => { if (!playing && step >= total - 1) go(0); set({ playing: !playing }); }, next: () => go(step + 1), prev: () => go(step - 1),
  };
  return (
    <section ref={ref} aria-label={tr("Програвач")} style={{ width: `min(720px, calc(100vw - 72px - ${Math.max(innerWidth < 820 ? 12 : 68, insets.right)}px))` }} className="@container panel pointer-events-auto absolute bottom-3 left-[72px] flex items-center gap-4 px-3 py-2.5">
      <div className="flex shrink-0 items-center gap-0.5">
        <IconButton icon="prev" label={tr("Попередній крок (←)")} onClick={t.prev} disabled={!t.prev || (!custom && step === 0)} />
        <Button tone="solid" onClick={t.toggle} aria-label={t.playing ? tr('Пауза (Space)') : tr('Відтворити (Space)')} title={t.playing ? tr('Пауза (Space)') : tr('Відтворити (Space)')} className="size-9 rounded-full px-0"><Icon d={t.playing ? ICONS.pause : ICONS.play} fill /></Button>
        <IconButton icon="next" label={`${t.nextLabel} (→)`} onClick={t.next} disabled={!custom && step >= total - 1} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2"><strong className="truncate text-[13px] font-semibold">{t.title}</strong>{!custom && <span className="num shrink-0 text-xs text-dim">{step + 1}{tr(' з ')}{total}</span>}</div>
        <Rich text={t.text} className="text-[13px] leading-snug text-soft" />
      </div>
      <div className="@max-[600px]:hidden"><SpeedControl /></div>
    </section>
  );
}

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const s = useApp.getState();
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK') { e.preventDefault(); s.set({ search: !s.search }); return; }
      if (/INPUT|TEXTAREA|SELECT/.test(el.tagName) && (el as HTMLInputElement).type !== 'range') return;
      if (e.metaKey || e.ctrlKey || e.altKey || s.search || s.intro) return;
      const click = (label: string) => document.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]:not(:disabled)`)?.click();
      const arrows = (el as HTMLInputElement).type === 'range';
      const map: Record<string, () => void> = {
        Space: () => { if (el.tagName !== 'BUTTON') { e.preventDefault(); click(s.playing || useTransport.getState().custom?.playing ? tr('Пауза') : tr('Відтворити')); } },
        ArrowRight: () => !arrows && click(tr('Наступн')), ArrowLeft: () => !arrows && click(tr('Попередн')),
        KeyW: () => panBy(0, 1), KeyS: () => panBy(0, -1), KeyA: () => panBy(-1, 0), KeyD: () => panBy(1, 0),
        KeyQ: () => orbitBy(0.4, 0), KeyE: () => orbitBy(-0.4, 0), Equal: () => zoomBy(0.75), Minus: () => zoomBy(1.33), KeyR: resetCamera, KeyP: () => usePanels.getState().toggle(),
        KeyF: () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); },
        Escape: () => (s.mode === 'journey' ? useApp.setState({ journey: { ...s.journey, article: null } }) : s.select(null)),
      };
      map[e.code]?.();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
}
