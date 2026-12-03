import { useEffect, useMemo, useState } from 'react';
import { REGIONS } from '../data/regions';
import { useT } from '../i18n';
import { useGame } from '../store/game';
import { useMapConfig } from '../store/map';
import { isMastered, useProgress } from '../store/progress';
import { useSettings } from '../store/settings';
import { ALL_CATEGORIES, type Mode, type RegionData } from '../types';
import { Panel, Segmented } from '../components/ui';
import { PlacePicker } from '../components/PlacePicker';

const MODE_ICONS: Record<Mode, string> = { learn: '🧭', find: '📍', name: '🏷️', timed: '⏱️' };

export function Home({ data }: { data: RegionData }) {
  const t = useT();
  const settings = useSettings();
  const stats = useProgress((s) => s.stats);
  const resetProgress = useProgress((s) => s.reset);
  const start = useGame((s) => s.start);
  const configure = useMapConfig((s) => s.configure);
  const [confirmReset, setConfirmReset] = useState(false);
  const [picking, setPicking] = useState(false);

  const pool = useMemo(() => {
    const excludedSet = new Set(settings.excluded);
    return data.items.filter((i) => settings.categories.includes(i.cat) && !excludedSet.has(i.key));
  }, [data, settings.categories, settings.excluded]);

  useEffect(() => {
    configure({ active: settings.categories, hover: true });
  }, [settings.categories, configure]);

  const counts = useMemo(() => {
    const out = {} as Record<string, { total: number; mastered: number }>;
    for (const c of ALL_CATEGORIES) out[c] = { total: 0, mastered: 0 };
    for (const i of data.items) {
      out[i.cat].total++;
      if (isMastered(stats[i.key])) out[i.cat].mastered++;
    }
    return out;
  }, [data, stats]);

  const empty = pool.length === 0;

  return (
    <>
    <Panel side="left">
      <p className="text-sm text-stone-500">{t.tagline}</p>

      <Section title={t.scope}>
        <div className="flex flex-wrap gap-2">
          {REGIONS.map((r) => (
            <button
              key={r.id}
              disabled={!r.available}
              onClick={() => settings.set({ region: r.id })}
              className={`rounded-full border px-3 py-1 text-sm font-medium transition ${
                settings.region === r.id
                  ? 'border-stone-800 bg-stone-800 text-white'
                  : r.available
                    ? 'border-stone-300 bg-white hover:border-stone-500'
                    : 'cursor-not-allowed border-dashed border-stone-300 text-stone-400'
              }`}
            >
              {t.regions[r.id]}
              {!r.available && <span className="ml-1 text-xs">({t.soon})</span>}
            </button>
          ))}
        </div>
      </Section>

      <Section title={t.whatToLearn}>
        <div className="grid grid-cols-2 gap-2">
          {ALL_CATEGORIES.map((c) => {
            const on = settings.categories.includes(c);
            const { total, mastered } = counts[c];
            return (
              <button
                key={c}
                onClick={() => settings.toggleCategory(c)}
                aria-pressed={on}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  on ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600' : 'border-stone-200 bg-white hover:border-stone-400'
                }`}
              >
                <div className="flex items-center justify-between text-sm font-semibold">
                  <span>{t.categories[c]}</span>
                  <span className={`text-xs ${on ? 'text-emerald-700' : 'text-stone-400'}`}>{on ? '✓' : total}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-200">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${total ? (mastered / total) * 100 : 0}%` }} />
                </div>
                <div className="mt-1 text-[11px] text-stone-500">
                  {mastered}/{total} {t.mastered}
                </div>
              </button>
            );
          })}
        </div>
        {empty && <p className="mt-2 text-sm text-red-600">{settings.categories.length ? t.pickPlaces : t.pickCategory}</p>}
        <button
          onClick={() => setPicking(true)}
          className="mt-2 text-xs font-semibold text-emerald-700 underline-offset-2 hover:underline"
        >
          {t.choosePlaces}
        </button>
      </Section>

      <Section title={t.chooseMode}>
        <div className="space-y-2">
          {(['learn', 'find', 'name', 'timed'] as Mode[]).map((m) => (
            <button
              key={m}
              disabled={empty}
              onClick={() => start(m, pool)}
              className="group flex w-full items-center gap-3 rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-stone-500 hover:shadow disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="text-2xl" aria-hidden>{MODE_ICONS[m]}</span>
              <span className="flex-1">
                <span className="block font-semibold">{t.modes[m].title}</span>
                <span className="block text-xs text-stone-500">{t.modes[m].desc}</span>
              </span>
              <span className="text-stone-300 transition group-hover:text-stone-700">▶</span>
            </button>
          ))}
        </div>

        <div className="mt-3 space-y-2 rounded-xl bg-stone-100 p-3 text-sm">
          <Row label={t.questions}>
            <Segmented
              value={settings.count}
              options={[[10, '10'], [20, '20'], [0, t.all]]}
              onChange={(v) => settings.set({ count: v })}
            />
          </Row>
          <Row label={`${t.modes.name.title}: ${t.answerStyle.toLowerCase()}`}>
            <Segmented
              value={settings.answerStyle}
              options={[['choices', t.choices], ['typing', t.typing]]}
              onChange={(v) => settings.set({ answerStyle: v })}
            />
          </Row>
          <Row label={`${t.modes.timed.title}: ${t.duration.toLowerCase()}`}>
            <Segmented
              value={settings.timedSeconds}
              options={[[60, '60 s'], [120, '120 s']]}
              onChange={(v) => settings.set({ timedSeconds: v })}
            />
          </Row>
          <Row label={t.hoverNames}>
            <Segmented
              value={settings.hoverNames}
              options={[[true, t.on], [false, t.off]]}
              onChange={(v) => settings.set({ hoverNames: v })}
            />
          </Row>
        </div>
      </Section>

      <div className="pt-1 text-right">
        <button
          onClick={() => {
            if (confirmReset) {
              resetProgress();
              setConfirmReset(false);
            } else setConfirmReset(true);
          }}
          onBlur={() => setConfirmReset(false)}
          className="text-xs text-stone-400 underline-offset-2 hover:text-red-600 hover:underline"
        >
          {confirmReset ? t.resetConfirm : t.resetProgress}
        </button>
      </div>
    </Panel>
    {picking && <PlacePicker items={data.items} onClose={() => setPicking(false)} />}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-500">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-stone-600">{label}</span>
      {children}
    </div>
  );
}
