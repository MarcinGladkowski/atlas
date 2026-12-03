import { useEffect, useMemo, useState } from 'react';
import { itemName, useT } from '../i18n';
import { useSettings } from '../store/settings';
import { ALL_CATEGORIES, type Category, type Item } from '../types';
import { Button } from './ui';

/** Lets the player untick individual places. Ticked places are the ones games use. */
export function PlacePicker({ items, onClose }: { items: Item[]; onClose: () => void }) {
  const t = useT();
  const lang = useSettings((s) => s.lang);
  const excluded = useSettings((s) => s.excluded);
  const categories = useSettings((s) => s.categories);
  const set = useSettings((s) => s.set);

  const groups = useMemo(
    () =>
      ALL_CATEGORIES.map((cat) => ({
        cat,
        items: items
          .filter((i) => i.cat === cat)
          .sort((a, b) => itemName(a, lang).localeCompare(itemName(b, lang), lang)),
      })).filter((g) => g.items.length > 0),
    [items, lang],
  );

  const [tab, setTab] = useState<Category | null>(null);
  const active = groups.find((g) => g.cat === tab) ?? groups.find((g) => categories.includes(g.cat)) ?? groups[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!active) return null;

  const excludedSet = new Set(excluded);
  const selected = active.items.filter((i) => !excludedSet.has(i.key)).length;

  const toggle = (key: string) =>
    set({ excluded: excludedSet.has(key) ? excluded.filter((k) => k !== key) : [...excluded, key] });
  const selectAll = () => {
    const keys = new Set(active.items.map((i) => i.key));
    set({ excluded: excluded.filter((k) => !keys.has(k)) });
  };
  const selectNone = () => set({ excluded: [...new Set([...excluded, ...active.items.map((i) => i.key)])] });

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-stone-900/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.choosePlaces}
        className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex flex-wrap gap-1.5">
          {groups.map((g) => (
            <button
              key={g.cat}
              aria-pressed={g.cat === active.cat}
              onClick={() => setTab(g.cat)}
              className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                g.cat === active.cat ? 'border-stone-800 bg-stone-800 text-white' : 'border-stone-300 bg-white hover:border-stone-500'
              }`}
            >
              {t.categories[g.cat]}
            </button>
          ))}
        </div>

        <div className="mb-2 flex items-center justify-between gap-2 text-sm">
          <span className="text-stone-600">{t.placesCount(selected, active.items.length)}</span>
          <span className="flex gap-2">
            <button onClick={selectAll} className="text-xs font-semibold text-emerald-700 hover:underline">
              {t.selectAll}
            </button>
            <button onClick={selectNone} className="text-xs font-semibold text-stone-500 hover:underline">
              {t.selectNone}
            </button>
          </span>
        </div>

        <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
          {active.items.map((item) => (
            <li key={item.key}>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" checked={!excludedSet.has(item.key)} onChange={() => toggle(item.key)} />
                <span className="truncate">{itemName(item, lang)}</span>
              </label>
            </li>
          ))}
        </ul>

        <div className="mt-4 text-right">
          <Button onClick={onClose}>{t.done}</Button>
        </div>
      </div>
    </div>
  );
}
