import { useEffect, useId, useState } from 'react';
import { formatWeight, HABITS, isDone, parseWeight, weekHabitStats, weekSummaryText } from '../lib/habits';
import { weekDays } from '../lib/dates';
import { useStore } from '../store/store';
import type { DateKey } from '../types';
import { CheckIcon } from './Icon';

interface Props {
  date: DateKey;
  today: DateKey;
}

/** Копирование и на http по LAN-IP, где navigator.clipboard недоступен. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* падаем на запасной способ */
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  return ok;
}

/**
 * Ежедневные привычки: три галочки (одно нажатие — отметить), вес утром
 * и счёт за неделю, открытую в полоске недели. Отдельно от категорий и наград.
 */
export function HabitsCard({ date, today }: Props) {
  const headingId = useId();
  const weightId = useId();
  const habits = useStore((s) => s.habits);
  const toggleHabit = useStore((s) => s.toggleHabit);
  const setWeight = useStore((s) => s.setWeight);

  const days = weekDays(date);
  const stats = weekHabitStats(habits, days);
  const saved = habits?.[date]?.weight;
  const future = date > today;

  const [weightText, setWeightText] = useState(saved !== undefined ? formatWeight(saved) : '');
  useEffect(() => setWeightText(saved !== undefined ? formatWeight(saved) : ''), [saved, date]);

  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const commitWeight = () => {
    const w = parseWeight(weightText);
    if (weightText.trim() && w === undefined) {
      // не похоже на вес — возвращаем что было
      setWeightText(saved !== undefined ? formatWeight(saved) : '');
      return;
    }
    if (w !== saved) setWeight(date, w);
    else if (w !== undefined) setWeightText(formatWeight(w)); // «80.6» → «80,6»
  };

  return (
    <section className="card habits" aria-labelledby={headingId}>
      <div className="habits__head">
        <h2 id={headingId} className="label">
          Привычки дня
        </h2>
        <span className="habits__week">за неделю</span>
      </div>

      <div className="habits__row">
        {HABITS.map((h, i) => {
          const done = isDone(habits, date, h.id);
          const s = stats[i];
          return (
            <button
              key={h.id}
              type="button"
              className="habit"
              aria-pressed={done}
              disabled={future}
              title={h.hint}
              aria-label={`${h.name}: ${h.hint}${done ? ', отмечено' : ''}. За неделю ${s.done} из ${s.total}`}
              onClick={() => toggleHabit(date, h.id)}
            >
              <span className="habit__box" aria-hidden="true">
                {done && <CheckIcon />}
              </span>
              <span className="habit__name">{h.name}</span>
              <span className="habit__count" aria-hidden="true">
                {s.done}/{s.total}
              </span>
            </button>
          );
        })}
      </div>

      <div className="habits__foot">
        <label className="weight" htmlFor={weightId}>
          <span className="weight__label">Вес утром</span>
          <input
            id={weightId}
            className="weight__input"
            aria-label="Вес утром, кг"
            inputMode="decimal"
            autoComplete="off"
            placeholder="—"
            disabled={future}
            value={weightText}
            onChange={(e) => setWeightText(e.target.value)}
            onBlur={commitWeight}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          <span className="weight__unit">кг</span>
        </label>
        <button
          type="button"
          className="btn habits__copy"
          onClick={async () => setCopied((await copyText(weekSummaryText(habits, days, today))) ? 'ok' : 'fail')}
        >
          {copied === 'ok' ? 'Скопировано ✓' : copied === 'fail' ? 'Не вышло' : 'Скопировать итог недели'}
        </button>
      </div>
    </section>
  );
}
