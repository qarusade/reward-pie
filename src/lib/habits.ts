import type { DateKey, DayHabits, HabitId } from '../types';
import { formatWeekRange, fromKey, weekdayShort } from './dates';

/** Три ежедневные привычки. Порядок здесь — порядок кнопок и строк в итоге недели. */
export const HABITS: { id: HabitId; name: string; hint: string }[] = [
  { id: 'workout', name: 'Зарядка', hint: 'сделал зарядку' },
  { id: 'food', name: 'Еда', hint: 'приготовил или поел нормально, без случайной еды' },
  { id: 'walk', name: 'Прогулка', hint: 'вышел погулять' },
];

export type HabitLog = Record<DateKey, DayHabits>;

/** Отметка привычки за день; нет записи — не отмечено. */
export function isDone(log: HabitLog | undefined, date: DateKey, id: HabitId): boolean {
  return log?.[date]?.[id] === true;
}

/** Убирает пустые записи дня, чтобы лог не рос от снятых галочек. */
function cleanDay(day: DayHabits): DayHabits | undefined {
  const out: DayHabits = {};
  for (const h of HABITS) if (day[h.id]) out[h.id] = true;
  if (day.weight !== undefined) out.weight = day.weight;
  return Object.keys(out).length ? out : undefined;
}

function setDay(log: HabitLog, date: DateKey, day: DayHabits): HabitLog {
  const next = { ...log };
  const clean = cleanDay(day);
  if (clean) next[date] = clean;
  else delete next[date];
  return next;
}

export function toggleHabit(log: HabitLog | undefined, date: DateKey, id: HabitId): HabitLog {
  const day = log?.[date] ?? {};
  return setDay(log ?? {}, date, { ...day, [id]: !day[id] });
}

export function setWeight(log: HabitLog | undefined, date: DateKey, weight: number | undefined): HabitLog {
  const day = log?.[date] ?? {};
  return setDay(log ?? {}, date, { ...day, weight });
}

/** «80,6» / «80.6» / « 81 » → число; пусто или мусор → undefined. Разумные границы: 30–300 кг. */
export function parseWeight(text: string): number | undefined {
  const n = Number(text.trim().replace(',', '.'));
  if (!text.trim() || !Number.isFinite(n) || n < 30 || n > 300) return undefined;
  return Math.round(n * 10) / 10;
}

/** 80.6 → «80,6»; 81 → «81». */
export function formatWeight(w: number): string {
  return String(w).replace('.', ',');
}

export interface HabitWeekStat {
  id: HabitId;
  name: string;
  done: number;
  /** Всегда 7: неделя целиком, как «зарядка 3/7». */
  total: number;
}

export function weekHabitStats(log: HabitLog | undefined, days: DateKey[]): HabitWeekStat[] {
  return HABITS.map((h) => ({
    id: h.id,
    name: h.name,
    done: days.filter((d) => isDone(log, d, h.id)).length,
    total: days.length,
  }));
}

const dm = (key: DateKey) => {
  const d = fromKey(key);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/**
 * Текст для «Скопировать итог недели» — вставляется в недельный обзор (Markdown).
 * Дни после `today` помечаются «впереди», чтобы не путать их с невыполненными.
 */
export function weekSummaryText(log: HabitLog | undefined, days: DateKey[], today: DateKey): string {
  const year = fromKey(days[days.length - 1]).getFullYear();
  const lines: string[] = [];
  lines.push(`Reward Pie, привычки: ${formatWeekRange(days)} ${year}`);
  lines.push(
    weekHabitStats(log, days)
      .map((s) => `${s.name} ${s.done}/${s.total}`)
      .join(' · '),
  );
  const weights = days.map((d) => log?.[d]?.weight).filter((w): w is number => w !== undefined);
  if (weights.length) {
    const firstW = weights[0];
    const lastW = weights[weights.length - 1];
    const delta = Math.round((lastW - firstW) * 10) / 10;
    lines.push(
      weights.length === 1
        ? `Вес: ${formatWeight(firstW)} кг (1 замер)`
        : `Вес: ${formatWeight(firstW)} → ${formatWeight(lastW)} кг (${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${formatWeight(Math.abs(delta))}), замеров ${weights.length}`,
    );
  }
  lines.push('');
  for (const d of days) {
    const head = `- ${weekdayShort(d)} ${dm(d)}:`;
    if (d > today) {
      lines.push(`${head} впереди`);
      continue;
    }
    const marks = HABITS.map((h) => `${h.name.toLowerCase()} ${isDone(log, d, h.id) ? '✓' : '✗'}`).join(', ');
    const w = log?.[d]?.weight;
    lines.push(`${head} ${marks}${w !== undefined ? `, вес ${formatWeight(w)}` : ''}`);
  }
  return lines.join('\n');
}

