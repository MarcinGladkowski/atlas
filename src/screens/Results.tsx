import { useEffect, useMemo } from 'react';
import { itemName, useT } from '../i18n';
import { useGame, type RoundResult } from '../store/game';
import { useMapConfig } from '../store/map';
import { useSettings } from '../store/settings';
import { ALL_CATEGORIES, type Mark, type RegionData } from '../types';
import { Button, Panel } from '../components/ui';

export function Results({ data, result }: { data: RegionData; result: RoundResult }) {
  const t = useT();
  const lang = useSettings((s) => s.lang);
  const categories = useSettings((s) => s.categories);
  const hoverNames = useSettings((s) => s.hoverNames);
  const start = useGame((s) => s.start);
  const home = useGame((s) => s.home);
  const configure = useMapConfig((s) => s.configure);

  const total = result.answers.length;
  const right = result.answers.filter((a) => a.correct).length;
  const missed = useMemo(() => {
    const seen = new Set<string>();
    return result.answers.filter((a) => !a.correct && !seen.has(a.item.key) && seen.add(a.item.key)).map((a) => a);
  }, [result]);

  // Show the round on the map: green for right, red for missed.
  useEffect(() => {
    const marks: Record<string, Mark> = {};
    for (const a of result.answers) if (marks[a.item.key] !== 'wrong') marks[a.item.key] = a.correct ? 'correct' : 'wrong';
    const cats = ALL_CATEGORIES.filter((c) => result.answers.some((a) => a.item.cat === c));
    configure({
      active: cats,
      hover: true,
      marks,
      labels: missed.map((a) => ({ item: a.item, text: itemName(a.item, lang), tone: 'wrong' as const })),
      tooltip: hoverNames ? (item) => itemName(item, lang) : undefined,
    });
  }, [result, missed, lang, hoverNames, configure]);

  const pool = data.items.filter((i) => categories.includes(i.cat));
  const playMode = result.mode;

  return (
    <Panel side="left">
      <h1 className="font-display text-2xl font-bold">{t.results}</h1>
      <div className="text-sm text-stone-500">{t.modes[playMode].title}</div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Stat label={t.score} value={result.score != null ? String(result.score) : `${right}/${total}`} />
        <Stat label={t.accuracy} value={total ? `${Math.round((right / total) * 100)}%` : '—'} />
      </div>
      {result.newBest && <div className="mt-3 rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-800">🏆 {t.newBest}</div>}

      <h2 className="mt-5 mb-2 text-xs font-bold uppercase tracking-wider text-stone-500">{t.mistakes}</h2>
      {missed.length === 0 ? (
        <p className="text-sm text-emerald-700">{t.noMistakes}</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {missed.map((a) => (
            <li key={a.item.key} className="flex justify-between gap-2 rounded-lg bg-red-50 px-2 py-1">
              <b>{itemName(a.item, lang)}</b>
              {a.given && <span className="truncate text-stone-500 line-through">{a.given}</span>}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {missed.length > 0 && playMode !== 'timed' && (
          <Button onClick={() => start(playMode, missed.map((a) => a.item))}>{t.practiceMistakes}</Button>
        )}
        <Button variant={missed.length > 0 && playMode !== 'timed' ? 'ghost' : 'primary'} onClick={() => start(playMode, pool)}>
          {t.playAgain}
        </Button>
        <Button variant="ghost" onClick={home}>
          {t.menu}
        </Button>
      </div>
    </Panel>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-stone-100 p-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</div>
      <div className="font-display text-3xl font-bold">{value}</div>
    </div>
  );
}
