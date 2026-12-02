import { useT } from '../i18n';
import { useGame } from '../store/game';
import { useSettings } from '../store/settings';
import type { Lang } from '../types';

export function TopBar() {
  const t = useT();
  const lang = useSettings((s) => s.lang);
  const set = useSettings((s) => s.set);
  const screen = useGame((s) => s.screen);
  const home = useGame((s) => s.home);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3">
      <button
        onClick={home}
        className="pointer-events-auto flex items-center gap-2 rounded-xl bg-white/90 px-3 py-2 shadow-md backdrop-blur hover:bg-white"
        title={t.menu}
      >
        <Logo />
        <span className="font-display text-lg font-bold tracking-tight">{t.appName}</span>
        {screen.name !== 'home' && <span className="ml-1 text-sm text-stone-500">← {t.menu}</span>}
      </button>
      <div className="pointer-events-auto flex overflow-hidden rounded-xl bg-white/90 text-sm font-semibold shadow-md backdrop-blur">
        {(['pl', 'en'] as Lang[]).map((l) => (
          <button
            key={l}
            onClick={() => set({ lang: l })}
            className={`px-3 py-2 uppercase ${lang === l ? 'bg-stone-800 text-white' : 'hover:bg-stone-100'}`}
            aria-pressed={lang === l}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

function Logo() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="15" fill="#a9cbe0" stroke="#3b3a36" strokeWidth="1.5" />
      <path
        d="M13 6c3-1 7 0 8 2s3 3 3 5-2 3-2 5 1 4-1 6-4 2-5 0-1-4-3-5-3-3-2-5 0-4 1-5 0-3 1-3z"
        fill="#f1d9a8"
        stroke="#3b3a36"
        strokeWidth="1.2"
      />
    </svg>
  );
}
