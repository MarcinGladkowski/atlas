import type { ReactNode } from 'react';

/** Floating panel over the map: a side column on desktop, a bottom sheet on phones. */
export function Panel({ children, side = 'left' }: { children: ReactNode; side?: 'left' | 'right' }) {
  return (
    <div
      className={`absolute inset-x-0 bottom-0 z-10 max-h-[60%] overflow-y-auto rounded-t-2xl bg-white/95 p-4 shadow-2xl backdrop-blur md:inset-x-auto md:top-20 md:bottom-4 md:max-h-none md:w-[380px] md:rounded-2xl ${
        side === 'left' ? 'md:left-3' : 'md:right-3'
      }`}
    >
      {children}
    </div>
  );
}

/** Card pinned to the top-centre of the map, used for the current question. */
export function QuestionCard({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-16 z-10 flex justify-center px-3 md:top-3">
      <div className="pointer-events-auto w-full max-w-xl rounded-2xl bg-white/95 px-4 py-3 shadow-xl backdrop-blur">{children}</div>
    </div>
  );
}

export function Segmented<T extends string | number | boolean>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex overflow-hidden rounded-lg border border-stone-300 bg-white">
      {options.map(([v, label]) => (
        <button
          key={String(v)}
          onClick={() => onChange(v)}
          aria-pressed={v === value}
          className={`px-2.5 py-1 text-xs font-semibold ${v === value ? 'bg-stone-800 text-white' : 'hover:bg-stone-100'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  disabled,
  type = 'button',
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'ghost';
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  const cls =
    variant === 'primary'
      ? 'bg-stone-800 text-white hover:bg-stone-700'
      : 'bg-stone-100 text-stone-700 hover:bg-stone-200';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-40 ${cls}`}
    >
      {children}
    </button>
  );
}

export function ProgressDots({ total, index, results }: { total: number; index: number; results: (boolean | undefined)[] }) {
  if (total > 30) {
    return (
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
        <div className="h-full bg-stone-700 transition-all" style={{ width: `${(index / total) * 100}%` }} />
      </div>
    );
  }
  return (
    <div className="flex gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 flex-1 rounded-full ${
            results[i] === true ? 'bg-emerald-500' : results[i] === false ? 'bg-red-500' : i === index ? 'bg-stone-700' : 'bg-stone-200'
          }`}
        />
      ))}
    </div>
  );
}
