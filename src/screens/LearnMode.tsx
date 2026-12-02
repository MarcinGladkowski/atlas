import { useEffect, useMemo, useState } from 'react';
import { normalize } from '../game/answers';
import { itemName, useT } from '../i18n';
import { nextFocusKey, useMapConfig } from '../store/map';
import { useProgress } from '../store/progress';
import { useSettings } from '../store/settings';
import { ALL_CATEGORIES, type Item, type RegionData } from '../types';
import { Panel } from '../components/ui';
import { panelPadding } from '../components/MapView';
import { MAX_BOX } from '../game/srs';

export function LearnMode({ items }: { data: RegionData; items: Item[] }) {
  const t = useT();
  const lang = useSettings((s) => s.lang);
  const hoverNames = useSettings((s) => s.hoverNames);
  const stats = useProgress((s) => s.stats);
  const configure = useMapConfig((s) => s.configure);
  const [selected, setSelected] = useState<Item | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState('');
  const [focusKey, setFocusKey] = useState(0);

  const cats = useMemo(() => ALL_CATEGORIES.filter((c) => items.some((i) => i.cat === c)), [items]);

  useEffect(() => {
    const labels = showAll
      ? items.map((item) => ({ item, text: itemName(item, lang), tone: item.key === selected?.key ? ('selected' as const) : ('plain' as const) }))
      : selected
        ? [{ item: selected, text: itemName(selected, lang), tone: 'selected' as const }]
        : [];
    configure({
      active: cats,
      hover: true,
      marks: selected ? { [selected.key]: 'selected' } : {},
      labels,
      focus: selected && focusKey ? { bbox: selected.bbox, key: focusKey, maxZoom: 5, padding: panelPadding() } : null,
      tooltip: (item) => (hoverNames && items.includes(item) ? itemName(item, lang) : null),
      onPick: (hits) => {
        const hit = hits.find((h) => items.includes(h));
        setSelected(hit ?? null);
      },
    });
  }, [items, cats, selected, showAll, lang, hoverNames, focusKey, configure]);

  const filtered = useMemo(() => {
    const q = normalize(query);
    const list = q ? items.filter((i) => normalize(i.en).includes(q) || normalize(i.pl).includes(q)) : items;
    return [...list].sort((a, b) => itemName(a, lang).localeCompare(itemName(b, lang), lang));
  }, [items, query, lang]);

  const choose = (item: Item) => {
    setSelected(item);
    setFocusKey(nextFocusKey());
  };

  return (
    <Panel side="left">
      <h1 className="font-display text-xl font-bold">{t.modes.learn.title}</h1>
      <p className="mt-1 text-sm text-stone-500">{t.learnHint}</p>

      {selected && (
        <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-indigo-500">{t.kinds[selected.kind] ?? selected.kind}</div>
          <div className="font-display text-lg font-bold">{itemName(selected, lang)}</div>
          <div className="text-sm text-stone-500">{itemName(selected, lang === 'pl' ? 'en' : 'pl')}</div>
          {selected.elevation != null && (
            <div className="mt-1 text-sm">
              {t.elevation}: <b>{selected.elevation.toLocaleString(lang)} m</b>
            </div>
          )}
        </div>
      )}

      <label className="mt-3 flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="h-4 w-4 accent-stone-800" />
        {t.showAllNames}
      </label>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="🔎"
        className="mt-3 w-full rounded-lg border border-stone-300 px-3 py-1.5 text-sm outline-none focus:border-stone-600"
      />

      {cats.map((c) => {
        const list = filtered.filter((i) => i.cat === c);
        if (!list.length) return null;
        return (
          <div key={c} className="mt-3">
            <h2 className="mb-1 text-xs font-bold uppercase tracking-wider text-stone-500">{t.categories[c]}</h2>
            <ul className="grid grid-cols-2 gap-x-2">
              {list.map((i) => {
                const box = stats[i.key]?.box;
                return (
                  <li key={i.key}>
                    <button
                      onClick={() => choose(i)}
                      className={`flex w-full items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-left text-sm hover:bg-stone-100 ${
                        selected?.key === i.key ? 'bg-indigo-100 font-semibold' : ''
                      }`}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ background: box == null ? '#d6d3d1' : `hsl(${(box / MAX_BOX) * 120}, 65%, 45%)` }}
                      />
                      <span className="truncate">{itemName(i, lang)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </Panel>
  );
}
