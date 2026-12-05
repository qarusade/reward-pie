import { useMemo } from 'react';
import { CarryBanner } from '../components/CarryBanner';
import { CategoryCard } from '../components/CategoryCard';
import { HabitsCard } from '../components/HabitsCard';
import { PlusIcon } from '../components/Icon';
import { WeekStrip } from '../components/WeekStrip';
import { dayCarryOffer, findCarryOffer } from '../lib/carry';
import { addDays, dayTitle, formatLong, weekDays } from '../lib/dates';
import { byOrder } from '../lib/order';
import { categoriesForDay, dayStats, tasksForDay } from '../lib/stats';
import { useStore } from '../store/store';
import type { DateKey } from '../types';

interface Props {
  date: DateKey;
  today: DateKey;
  onSelectDate(date: DateKey): void;
  onEditCategory(id: string): void;
  onCreateCategory(): void;
}

export function TodayScreen({ date, today, onSelectDate, onEditCategory, onCreateCategory }: Props) {
  const categories = useStore((s) => s.categories);
  const tasks = useStore((s) => s.tasks);
  const carryDismissedFrom = useStore((s) => s.carryDismissedFrom);
  const carryOver = useStore((s) => s.carryOver);
  const carryDay = useStore((s) => s.carryDay);
  const carryTask = useStore((s) => s.carryTask);
  const dismissCarry = useStore((s) => s.dismissCarry);

  const dayTasks = useMemo(() => tasksForDay(tasks, date).sort(byOrder), [tasks, date]);
  const cats = useMemo(() => categoriesForDay(categories, dayTasks), [categories, dayTasks]);
  const stats = useMemo(() => dayStats(tasks, date), [tasks, date]);
  // На «Сегодня» — незакрытое за вчера; на прошлом дне — его незакрытое (кнопка «Перенести все»).
  const carry = useMemo(
    () =>
      date === today
        ? findCarryOffer(tasks, categories, today, carryDismissedFrom)
        : dayCarryOffer(tasks, categories, date, today),
    [tasks, categories, today, date, carryDismissedFrom],
  );
  const week = useMemo(
    () =>
      weekDays(date).map((key) => {
        const s = dayStats(tasks, key);
        return {
          key,
          pct: s.pct,
          total: s.total,
          hasTasks: s.total > 0,
          isFuture: key > today,
          isToday: key === today,
          isSelected: key === date,
        };
      }),
    [tasks, date, today],
  );

  return (
    <div className="page">
      <div className="today-top">
        <header className="day-head">
          <div className="day-head__text">
            <p className="eyebrow">{formatLong(date, today)}</p>
            <h1 className="title">{dayTitle(date, today)}</h1>
          </div>
          {date !== today && (
            <button type="button" className="btn" onClick={() => onSelectDate(today)}>
              К сегодня
            </button>
          )}
        </header>

        <section className="card summary" aria-label="Итог дня">
          <div className="summary__row">
            <div className="summary__stat">
              <span className="label">Итог дня</span>
              <div className="summary__line">
                <span className="summary__num">
                  {stats.done} из {stats.total}
                </span>
                <span className="pill">{stats.pct}%</span>
              </div>
            </div>
            <div className="summary__stat summary__stat--end">
              <span className="label">Открыто наград</span>
              <span className="summary__num">
                {stats.rewardsOpen}/{cats.length}
              </span>
            </div>
          </div>
          <WeekStrip
            days={week}
            today={today}
            onSelect={onSelectDate}
            onShiftWeek={(delta) => onSelectDate(addDays(date, 7 * delta))}
          />
        </section>
      </div>

      {date <= today && <HabitsCard date={date} today={today} />}

      {carry &&
        (date === today ? (
          <CarryBanner
            offer={carry}
            today={today}
            categories={categories}
            onCarry={() => carryOver(today)}
            onDismiss={() => dismissCarry(carry.to)}
          />
        ) : (
          <CarryBanner
            offer={carry}
            today={today}
            categories={categories}
            compact
            onCarry={() => {
              carryDay(date, today);
              onSelectDate(today);
            }}
          />
        ))}

      {cats.length === 0 ? (
        <div className="card empty">
          <p className="empty__title">Пока нет ни одной категории</p>
          <p className="empty__text">Создай категорию, выбери для неё награду — и добавляй задачи.</p>
        </div>
      ) : (
        <div className="cards">
          {cats.map((c) => (
            <CategoryCard
              key={c.id}
              category={c}
              tasks={dayTasks.filter((t) => t.categoryId === c.id)}
              date={date}
              onCarryTask={date < today ? (id) => carryTask(id, today) : undefined}
              onEdit={onEditCategory}
            />
          ))}
        </div>
      )}

      <button type="button" className="new-cat" onClick={onCreateCategory}>
        <PlusIcon /> Новая категория
      </button>
    </div>
  );
}
