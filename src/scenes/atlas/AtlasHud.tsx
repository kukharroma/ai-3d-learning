import { tr } from '../../i18n/index.ts';
import { TERM_BY_ID } from '../../content/registry';
import { useApp } from '../../store/app';
import { Button, cx, Group, Icon, ICONS, Lab, Rich } from '../../ui/kit';
import { EDGE_STYLE } from './AtlasWorld';
import { DIVE, type EdgeKind, LEVEL_BY_ID } from './levels';
import { diveInto, goUp } from './nav';
import { useAtlasUi } from './ui';

export function AtlasHud() {
  const { explore, setPath, select } = useApp();
  const { hidden, toggle, focus } = useAtlasUi();
  const level = LEVEL_BY_ID[explore.path[explore.path.length - 1]];
  const portals = level.nodes.filter((n) => n.child);
  const kinds = [...new Set(level.edges.map((e) => e.kind))] as EdgeKind[];
  const focused = level.nodes.find((n) => n.id === focus && n.child && explore.selected);
  const onRoute = explore.path.every((id, i) => DIVE[i] === id);
  return (
    <Lab title={level.title} footer={
      <div className="flex gap-2">
        <Button onClick={goUp} disabled={explore.path.length === 1}><Icon d={ICONS.up} />{tr('Рівнем вище')}</Button>
        {focused && <Button tone="solid" onClick={() => { select(null); diveInto(focused); }}><Icon d={ICONS.down} />{tr('Зануритись')}</Button>}
      </div>}>
      <Rich text={level.text} className="text-[13px] leading-relaxed text-soft" />
      {portals.length > 0 && (
        <Group title={tr("Зануритись глибше")}>
          <ul className="flex flex-wrap gap-1.5">
            {portals.map((n) => <li key={n.id}><Button className="h-7 px-2.5 text-xs" onClick={() => { select(null); diveInto(n); }}>{n.label === '×' ? 'Matrix Multiplication' : n.label}</Button></li>)}
          </ul>
          <p className="text-xs text-dim">{tr('Або наближай колесом миші до вузла з кільцем: він розкриється сам.')}</p>
        </Group>
      )}
      <Group title={tr("Глибина")}>
        <ol className="relative space-y-0.5 before:absolute before:inset-y-3 before:left-[5px] before:w-px before:bg-line">
          {(onRoute ? DIVE : explore.path).map((id, i) => {
            const at = i === explore.path.length - 1, done = i < explore.path.length;
            return (
              <li key={id}><button type="button" disabled={at} onClick={() => { select(null); setPath((onRoute ? DIVE : explore.path).slice(0, i + 1)); }} className="flex w-full items-center gap-2.5 rounded py-0.5 text-left text-[13px] enabled:hover:text-ink">
                <span className={cx('relative size-[11px] shrink-0 rounded-full border-2', at ? 'border-data bg-data' : done ? 'border-data bg-void' : 'border-white/25 bg-void')} />
                <span className={at ? 'font-medium text-ink' : done ? 'text-soft' : 'text-dim'}>{LEVEL_BY_ID[id].title}</span>
              </button></li>
            );
          })}
        </ol>
      </Group>
      {kinds.length > 1 && (
        <Group title={tr("Зв’язки")}>
          <ul className="space-y-1">
            {kinds.map((k) => (
              <li key={k}><button type="button" aria-pressed={!hidden.includes(k)} onClick={() => toggle(k)} className={cx('flex w-full items-center gap-2.5 text-left text-[13px]', hidden.includes(k) ? 'text-dim line-through' : 'text-soft hover:text-ink')}>
                <span className="h-0.5 w-5 rounded" style={{ background: EDGE_STYLE[k].color, opacity: hidden.includes(k) ? 0.25 : 1 }} />{EDGE_STYLE[k].label}
              </button></li>
            ))}
          </ul>
        </Group>
      )}
      <Button className="w-full" onClick={() => select(level.term)}>{tr('Стаття: ')}{TERM_BY_ID[level.term].title}</Button>
    </Lab>
  );
}
