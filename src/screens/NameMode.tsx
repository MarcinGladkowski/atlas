import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { makeChoices, matchesTyped } from '../game/answers';
import { pickItems } from '../game/srs';
import { itemName, useT } from '../i18n';
import { useGame, type Answer } from '../store/game';
import { nextFocusKey, useMapConfig } from '../store/map';
import { useProgress } from '../store/progress';
import { useSettings } from '../store/settings';
import { ALL_CATEGORIES, type Item, type RegionData } from '../types';
import { Button, ProgressDots, QuestionCard } from '../components/ui';

interface Feedback {
  correct: boolean;
  given?: string;
  pickedKey?: string;
}

/** "Name it": a place is highlighted, the player picks or types its name. */
export function NameMode({ data, items }: { data: RegionData; items: Item[] }) {
  const t = useT();
  const lang = useSettings((s) => s.lang);
  const count = useSettings((s) => s.count);
  const style = useSettings((s) => s.answerStyle);
  const record = useProgress((s) => s.record);
  const finish = useGame((s) => s.finish);
  const configure = useMapConfig((s) => s.configure);

  const cats = useMemo(() => ALL_CATEGORIES.filter((c) => items.some((i) => i.cat === c)), [items]);
  const [queue] = useState(() => pickItems(items, useProgress.getState().stats, count));
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [typed, setTyped] = useState('');
  const [focusKey, setFocusKey] = useState(() => nextFocusKey());
  const input = useRef<HTMLInputElement>(null);

  const target = queue[index];
  const choices = useMemo(() => (target ? makeChoices(target, data.items) : []), [target, data.items]);

  const submit = useCallback(
    (correct: boolean, given?: string, pickedKey?: string) => {
      if (!target || feedback) return;
      record(target.key, correct);
      setAnswers((a) => [...a, { item: target, correct, given: correct ? undefined : given }]);
      setFeedback({ correct, given, pickedKey });
    },
    [target, feedback, record],
  );

  const advance = useCallback(() => {
    if (index + 1 >= queue.length) {
      finish({ mode: 'name', answers });
      return;
    }
    setFeedback(null);
    setTyped('');
    setIndex((i) => i + 1);
    setFocusKey(nextFocusKey());
  }, [index, queue.length, answers, finish]);

  useEffect(() => {
    if (feedback?.correct) {
      const id = setTimeout(advance, 900);
      return () => clearTimeout(id);
    }
  }, [feedback, advance]);

  useEffect(() => {
    if (!feedback && style === 'typing') input.current?.focus();
  }, [index, feedback, style]);

  // Keyboard: 1-4 to pick an option, Enter to continue.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (feedback && !feedback.correct && e.key === 'Enter') {
        e.preventDefault();
        advance();
      } else if (!feedback && style === 'choices' && /^[1-4]$/.test(e.key)) {
        const c = choices[Number(e.key) - 1];
        if (c) submit(c.key === target.key, itemName(c, lang), c.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [feedback, style, choices, target, lang, submit, advance]);

  useEffect(() => {
    if (!target) return;
    configure({
      active: cats,
      hover: false,
      marks: { [target.key]: feedback ? (feedback.correct ? 'correct' : 'wrong') : 'target' },
      labels: feedback ? [{ item: target, text: itemName(target, lang), tone: feedback.correct ? 'correct' : 'target' }] : [],
      focus: { bbox: target.bbox, key: focusKey, maxZoom: target.cat === 'seas' ? 3.5 : 5 },
    });
  }, [target, feedback, cats, lang, focusKey, configure]);

  if (!target) return null;

  return (
    <QuestionCard>
      <div className="mb-2 flex items-center justify-between text-xs font-semibold text-stone-500">
        <span>
          {index + 1} {t.of} {queue.length}
        </span>
        <span>{t.kinds[target.kind] ?? target.kind}</span>
      </div>
      <ProgressDots total={queue.length} index={index} results={answers.map((a) => a.correct)} />
      <div className="mt-2 font-display text-lg font-bold">{t.whatIsThis}</div>

      {style === 'choices' ? (
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {choices.map((c, i) => {
            const isAnswer = c.key === target.key;
            const picked = feedback?.pickedKey === c.key;
            const tone = !feedback
              ? 'border-stone-200 bg-white hover:border-stone-600 hover:bg-stone-50'
              : isAnswer
                ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                : picked
                  ? 'border-red-400 bg-red-50 text-red-700'
                  : 'border-stone-200 bg-white opacity-50';
            return (
              <button
                key={c.key}
                disabled={!!feedback}
                onClick={() => submit(isAnswer, itemName(c, lang), c.key)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left font-semibold transition ${tone}`}
              >
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-stone-100 text-[11px] text-stone-500">{i + 1}</span>
                {itemName(c, lang)}
              </button>
            );
          })}
        </div>
      ) : (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (feedback) return;
            if (typed.trim()) submit(matchesTyped(typed, target), typed.trim());
          }}
        >
          <input
            ref={input}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={!!feedback}
            placeholder={t.typeName}
            autoComplete="off"
            className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-stone-700"
          />
          {!feedback && (
            <>
              <Button type="submit" disabled={!typed.trim()}>
                {t.check}
              </Button>
              <Button variant="ghost" onClick={() => submit(false)}>
                {t.showAnswer}
              </Button>
            </>
          )}
        </form>
      )}

      {feedback && (
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className={`text-sm font-semibold ${feedback.correct ? 'text-emerald-600' : 'text-red-600'}`}>
            {feedback.correct ? t.correct : t.wrong}{' '}
            <span className="font-normal text-stone-600">
              {t.itWas}: <b>{itemName(target, lang)}</b>
              {lang === 'pl' ? ` (${target.en})` : ` (${target.pl})`}
            </span>
          </div>
          {!feedback.correct && <Button onClick={advance}>{t.next} ↵</Button>}
        </div>
      )}
    </QuestionCard>
  );
}
