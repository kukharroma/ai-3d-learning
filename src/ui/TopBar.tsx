import { TERM_BY_ID } from '../content/registry';
import { LEVEL_BY_ID } from '../scenes/atlas/levels';
import { PHASES } from '../journey/stages';
import { useJourney } from '../journey/store';
import { SCENES, useApp } from '../store/app';
import { resetCamera } from '../three/director';
import { Button, cx, Icon, IconButton, ICONS, Segmented } from './kit';
import { LEVELS } from './InfoPanel';

function Crumb({ children, onClick, last }: { children: string; onClick?: () => void; last?: boolean }) {
  return (
    <li className="flex min-w-0 items-center gap-1.5 after:text-dim/60 after:content-['/'] last:after:content-none">
      {onClick && !last ? <button type="button" onClick={onClick} className="truncate text-soft hover:text-ink hover:underline">{children}</button> : <span aria-current={last ? 'page' : undefined} className={cx('truncate', last ? 'text-ink' : 'text-soft')}>{children}</span>}
    </li>
  );
}

function Breadcrumbs() {
  const { mode, explore, journey, setScene, setPath, select, set } = useApp();
  const frame = useJourney((s) => s.frames[journey.frame]);
  if (mode === 'journey') {
    const phase = PHASES.find((p) => p.id === frame?.stage.phase);
    return <><Crumb onClick={() => set({ intro: true })}>Journey</Crumb><Crumb>{phase?.title ?? ''}</Crumb><Crumb last>{frame?.stage.title ?? ''}</Crumb></>;
  }
  const scene = SCENES.find((s) => s.id === explore.scene)!;
  const term = explore.selected ? TERM_BY_ID[explore.selected] : null;
  const atlas = scene.id === 'atlas';
  return (
    <>
      <Crumb onClick={() => setScene('atlas')}>Explore</Crumb>
      {atlas
        ? explore.path.map((id, i) => <Crumb key={id} last={!term && i === explore.path.length - 1} onClick={() => { select(null); setPath(explore.path.slice(0, i + 1)); }}>{LEVEL_BY_ID[id].title}</Crumb>)
        : <Crumb last={!term} onClick={() => { select(null); resetCamera(); }}>{scene.title}</Crumb>}
      {term && !(atlas && LEVEL_BY_ID[explore.path[explore.path.length - 1]].term === term.id) && <Crumb last>{term.title}</Crumb>}
    </>
  );
}

export function TopBar() {
  const { mode, setMode, level, flat, set, intro } = useApp();
  const fullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); };
  return (
    <header className="pointer-events-auto absolute inset-x-0 top-0 flex h-14 items-center gap-4 border-b max-[820px]:gap-2 border-line bg-void/70 px-3 backdrop-blur-xl">
      <button type="button" onClick={() => set({ intro: !intro })} title="Про застосунок" className="flex items-center gap-2 text-[15px] font-semibold whitespace-nowrap"><img src="/favicon.svg" alt="" className="size-7" /><span className="max-xl:hidden">Inside AI</span></button>
      <Segmented label="Режим" value={mode} onChange={(m) => { set({ intro: false }); setMode(m); }} options={[{ value: 'explore', label: 'Explore', title: 'Вільне дослідження' }, { value: 'journey', label: 'Journey', title: 'Подорож запиту' }]} />
      <nav aria-label="Навігаційний шлях" className="min-w-0 flex-1 max-[820px]:invisible"><ol className="flex min-w-0 items-center gap-1.5 text-[13px]"><Breadcrumbs /></ol></nav>
      <Button onClick={() => set({ search: true })} className="text-soft"><Icon d={ICONS.search} /><span className="max-lg:hidden">Пошук</span><kbd className="num text-xs text-dim max-lg:hidden">⌘K</kbd></Button>
      <div className="max-lg:hidden"><Segmented label="Рівень деталізації" value={level} options={LEVELS} onChange={(v) => set({ level: v })} /></div>
      <Segmented label="Вимір" value={flat ? '2d' : '3d'} onChange={(v) => set({ flat: v === '2d' })} options={[{ value: '3d', label: '3D' }, { value: '2d', label: '2D' }]} />
      <IconButton icon="full" className="max-[820px]:hidden" label="На весь екран (F)" onClick={fullscreen} />
    </header>
  );
}
