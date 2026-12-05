import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { defaultCategories } from '../palette';
import {
  applyCarry,
  dayCarryOffer,
  deleteWithUncarry,
  findCarryOffer,
  taskCarryOffer,
  undoBulkCarry,
} from '../lib/carry';
import { newId } from '../lib/id';
import { moveTask, nextOrder, withOrder } from '../lib/order';
import { setWeight, toggleHabit, type HabitLog } from '../lib/habits';
import type { Category, DateKey, HabitId, Reward, Task } from '../types';
import { appStorage } from './storage';

export interface CategoryInput {
  name: string;
  color: string;
  reward: Reward;
}

interface Data {
  categories: Category[];
  tasks: Task[];
  /** Стартовые категории уже созданы (чтобы не создавать их повторно после удаления). */
  seeded: boolean;
  /**
   * «Не нужно» на плашке переноса: дни по этот включительно плашка больше не предлагает.
   * (Имя поля историческое — сначала здесь хранился один отклонённый день.)
   */
  carryDismissedFrom?: DateKey;
  /** Разовый ремонт массового переноса (см. undoBulkCarry) уже выполнен. */
  carryRepaired?: boolean;
  /** Ежедневные привычки и вес по дням (см. lib/habits.ts). Необязательное поле — версию не поднимает. */
  habits?: HabitLog;
}

interface Actions {
  addCategory(input: CategoryInput): string;
  updateCategory(id: string, patch: Partial<CategoryInput>): void;
  /** С задачами — в архив (история сохраняется), без задач — удаляется насовсем. */
  removeCategory(id: string): void;
  restoreCategory(id: string): void;
  addTask(categoryId: string, date: DateKey, title: string): void;
  toggleTask(id: string): void;
  /** Перетаскивание: ставит задачу на место другой из того же списка (категория + день). */
  moveTask(activeId: string, overId: string): void;
  deleteTask(id: string): void;
  /** Плашка на «Сегодня»: копирует на `today` незакрытое за вчера (см. lib/carry.ts). */
  carryOver(today: DateKey): void;
  /** Кнопка на экране прошлого дня: копирует на `today` незакрытое только из `day`. */
  carryDay(day: DateKey, today: DateKey): void;
  /** Кнопка у задачи прошлого дня: копирует на `today` только её. */
  carryTask(id: string, today: DateKey): void;
  /** «Не нужно»: плашка больше не предлагает дни по `upTo` включительно. */
  dismissCarry(upTo: DateKey): void;
  /** Галочка привычки за день: одно нажатие — отметить или снять. */
  toggleHabit(date: DateKey, id: HabitId): void;
  /** Вес утром за день, кг; undefined — стереть. */
  setWeight(date: DateKey, weight: number | undefined): void;
  seedIfNeeded(): void;
  /** Один раз после обновления: убрать лишние копии массового переноса. */
  repairCarryIfNeeded(): void;
}

export type StoreState = Data & Actions;

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      categories: [],
      tasks: [],
      seeded: false,

      addCategory(input) {
        const id = newId();
        const category: Category = {
          id,
          name: input.name.trim(),
          color: input.color,
          reward: { ...input.reward, name: input.reward.name.trim() },
          createdAt: Date.now(),
        };
        set((s) => ({ categories: [...s.categories, category] }));
        return id;
      },

      updateCategory(id, patch) {
        set((s) => ({
          categories: s.categories.map((c) =>
            c.id === id
              ? {
                  ...c,
                  ...patch,
                  name: (patch.name ?? c.name).trim(),
                  reward: patch.reward ? { ...patch.reward, name: patch.reward.name.trim() } : c.reward,
                }
              : c,
          ),
        }));
      },

      removeCategory(id) {
        set((s) =>
          s.tasks.some((t) => t.categoryId === id)
            ? { categories: s.categories.map((c) => (c.id === id ? { ...c, archived: true } : c)) }
            : { categories: s.categories.filter((c) => c.id !== id) },
        );
      },

      restoreCategory(id) {
        set((s) => ({ categories: s.categories.map((c) => (c.id === id ? { ...c, archived: false } : c)) }));
      },

      addTask(categoryId, date, title) {
        const clean = title.trim();
        if (!clean) return;
        set((s) => {
          const task: Task = {
            id: newId(),
            categoryId,
            date,
            title: clean,
            done: false,
            createdAt: Date.now(),
            order: nextOrder(s.tasks, categoryId, date),
          };
          return { tasks: [...s.tasks, task] };
        });
      },

      toggleTask(id) {
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, done: !t.done, doneAt: t.done ? undefined : Date.now() } : t,
          ),
        }));
      },

      moveTask(activeId, overId) {
        set((s) => {
          const tasks = moveTask(s.tasks, activeId, overId);
          return tasks === s.tasks ? s : { tasks };
        });
      },

      deleteTask(id) {
        set((s) => ({ tasks: deleteWithUncarry(s.tasks, id) }));
      },

      carryOver(today) {
        set((s) => {
          const offer = findCarryOffer(s.tasks, s.categories, today, s.carryDismissedFrom);
          return offer ? { tasks: applyCarry(s.tasks, offer, today, newId, Date.now()) } : s;
        });
      },

      carryDay(day, today) {
        set((s) => {
          const offer = dayCarryOffer(s.tasks, s.categories, day, today);
          return offer ? { tasks: applyCarry(s.tasks, offer, today, newId, Date.now()) } : s;
        });
      },

      carryTask(id, today) {
        set((s) => {
          const offer = taskCarryOffer(s.tasks, s.categories, id, today);
          return offer ? { tasks: applyCarry(s.tasks, offer, today, newId, Date.now()) } : s;
        });
      },

      dismissCarry(upTo) {
        set((s) => ({
          carryDismissedFrom: s.carryDismissedFrom && s.carryDismissedFrom > upTo ? s.carryDismissedFrom : upTo,
        }));
      },

      toggleHabit(date, id) {
        set((s) => ({ habits: toggleHabit(s.habits, date, id) }));
      },

      setWeight(date, weight) {
        set((s) => ({ habits: setWeight(s.habits, date, weight) }));
      },

      seedIfNeeded() {
        const s = get();
        if (s.seeded) return;
        set({ seeded: true, categories: s.categories.length ? s.categories : defaultCategories() });
      },

      repairCarryIfNeeded() {
        const s = get();
        if (s.carryRepaired) return;
        set({ carryRepaired: true, tasks: undoBulkCarry(s.tasks) });
      },
    }),
    {
      name: 'reward-pie',
      version: 2,
      storage: createJSONStorage(() => appStorage),
      migrate: (persisted, version) => migrate(persisted, version),
      partialize: (s): Data => ({
        categories: s.categories,
        tasks: s.tasks,
        seeded: s.seeded,
        carryDismissedFrom: s.carryDismissedFrom,
        carryRepaired: s.carryRepaired,
        habits: s.habits,
      }),
      onRehydrateStorage: () => (state) => {
        state?.seedIfNeeded();
        state?.repairCarryIfNeeded();
      },
    },
  ),
);

/**
 * Переход старых сохранённых данных на текущую схему.
 * v1 → v2: у задач появилось поле `order` (порядок внутри категории за день).
 *
 * Новые НЕобязательные поля (carriedTo, carriedFrom, carryDismissedFrom, carryRepaired, habits) версию не поднимают:
 * при смене версии старая копия приложения, если она где-то ещё запустится,
 * не сможет прочитать данные и запишет поверх пустые. Поднимать версию — только когда без этого никак.
 */
export function migrate(persisted: unknown, version: number): Data {
  const data = (persisted ?? {}) as Partial<Data>;
  let tasks = (data.tasks ?? []) as Task[];
  if (version < 2) tasks = withOrder(tasks);
  return {
    categories: data.categories ?? [],
    tasks,
    seeded: data.seeded ?? false,
    carryDismissedFrom: data.carryDismissedFrom,
    carryRepaired: data.carryRepaired,
    habits: data.habits,
  };
}

/** true, когда данные подняты из хранилища — до этого ничего не рисуем, чтобы не мигать пустотой. */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(() => useStore.persist.hasHydrated());
  useEffect(() => {
    const unsub = useStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useStore.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
}
