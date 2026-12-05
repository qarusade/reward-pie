import { describe, expect, it } from 'vitest';
import { weekDays } from './dates';
import { parseWeight, setWeight, toggleHabit, weekHabitStats, weekSummaryText } from './habits';

const week = weekDays('2026-12-04'); // 30 ноября – 6 декабря

describe('habits', () => {
  it('галочка ставится и снимается, пустой день из лога пропадает', () => {
    const a = toggleHabit(undefined, '2026-12-01', 'walk');
    expect(a).toEqual({ '2026-12-01': { walk: true } });
    expect(toggleHabit(a, '2026-12-01', 'walk')).toEqual({});
  });

  it('вес хранится рядом с галочками и стирается отдельно', () => {
    const a = setWeight(toggleHabit(undefined, '2026-12-01', 'food'), '2026-12-01', 80.6);
    expect(a).toEqual({ '2026-12-01': { food: true, weight: 80.6 } });
    expect(setWeight(a, '2026-12-01', undefined)).toEqual({ '2026-12-01': { food: true } });
  });

  it('вес читается с запятой и точкой, мусор — нет', () => {
    expect(parseWeight('80,6')).toBe(80.6);
    expect(parseWeight(' 81 ')).toBe(81);
    expect(parseWeight('80.66')).toBe(80.7);
    expect(parseWeight('')).toBeUndefined();
    expect(parseWeight('abc')).toBeUndefined();
    expect(parseWeight('8')).toBeUndefined();
  });

  it('статистика недели считает каждую привычку из 7', () => {
    let log = toggleHabit(undefined, '2026-11-30', 'workout');
    log = toggleHabit(log, '2026-12-02', 'workout');
    log = toggleHabit(log, '2026-12-02', 'food');
    log = toggleHabit(log, '2026-11-29', 'walk'); // прошлая неделя — не считается
    expect(weekHabitStats(log, week).map((s) => `${s.name} ${s.done}/${s.total}`)).toEqual([
      'Зарядка 2/7',
      'Еда 1/7',
      'Прогулка 0/7',
    ]);
  });

  it('итог недели: даты, счёт, вес и отметки по дням; будущие дни — «впереди»', () => {
    let log = toggleHabit(undefined, '2026-11-30', 'workout');
    log = toggleHabit(log, '2026-11-30', 'food');
    log = setWeight(log, '2026-11-30', 81.2);
    log = setWeight(log, '2026-12-03', 80.4);
    log = toggleHabit(log, '2026-12-04', 'walk');
    expect(weekSummaryText(log, week, '2026-12-04')).toBe(
      [
        'Reward Pie, привычки: 30 ноября – 6 декабря 2026',
        'Зарядка 1/7 · Еда 1/7 · Прогулка 1/7',
        'Вес: 81,2 → 80,4 кг (−0,8), замеров 2',
        '',
        '- Пн 30.11: зарядка ✓, еда ✓, прогулка ✗, вес 81,2',
        '- Вт 01.12: зарядка ✗, еда ✗, прогулка ✗',
        '- Ср 02.12: зарядка ✗, еда ✗, прогулка ✗',
        '- Чт 03.12: зарядка ✗, еда ✗, прогулка ✗, вес 80,4',
        '- Пт 04.12: зарядка ✗, еда ✗, прогулка ✓',
        '- Сб 05.12: впереди',
        '- Вс 06.12: впереди',
      ].join('\n'),
    );
  });

  it('итог без весов не пишет строку веса', () => {
    expect(weekSummaryText({}, week, '2026-12-10')).not.toContain('Вес');
  });
});
