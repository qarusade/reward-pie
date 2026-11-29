import { describe, expect, it } from 'vitest';
import {
  addDays,
  dayOfMonth,
  dayTitle,
  formatLong,
  formatWeekRange,
  relativeWeek,
  fromKey,
  toKey,
  weekDays,
  weekdayShort,
  weeksFrom,
} from './dates';

describe('dates', () => {
  it('ключ даты строится в локальном времени', () => {
    expect(toKey(new Date(2026, 10, 5, 23, 59))).toBe('2026-11-05');
    expect(toKey(fromKey('2026-01-09'))).toBe('2026-01-09');
  });

  it('addDays переходит через месяц и год', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('неделя начинается с понедельника', () => {
    // 5 ноября 2026 — четверг
    expect(weekDays('2026-11-05')).toEqual([
      '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08',
    ]);
    // воскресенье остаётся в той же неделе
    expect(weekDays('2026-11-08')[0]).toBe('2026-11-02');
    expect(weekdayShort('2026-11-05')).toBe('Чт');
    expect(dayOfMonth('2026-11-05')).toBe(5);
  });

  it('подписи на русском', () => {
    expect(formatLong('2026-11-05')).toBe('Четверг, 5 ноября');
    expect(formatLong('2025-11-05', '2026-11-05')).toContain('2025');
    expect(dayTitle('2026-11-05', '2026-11-05')).toBe('Сегодня');
    expect(dayTitle('2026-11-04', '2026-11-05')).toBe('Вчера');
    expect(dayTitle('2026-11-06', '2026-11-05')).toBe('Завтра');
    expect(dayTitle('2026-11-02', '2026-11-05')).toBe('Понедельник');
  });

  it('подпись недели и сдвиг в неделях', () => {
    expect(formatWeekRange(weekDays('2026-11-29'))).toBe('23–29 ноября');
    expect(formatWeekRange(weekDays('2026-12-01'))).toBe('30 ноября – 6 декабря');
    expect(formatWeekRange(weekDays('2026-12-31'))).toBe('28 декабря – 3 января');
    // 29 ноября 2026 — воскресенье
    expect(weeksFrom('2026-11-29', '2026-11-23')).toBe(0);
    expect(weeksFrom('2026-11-29', '2026-11-30')).toBe(1);
    expect(weeksFrom('2026-11-29', '2026-11-22')).toBe(-1);
    expect(weeksFrom('2026-11-29', '2027-01-04')).toBe(6);
  });

  it('относительная подпись недели', () => {
    expect([0, 1, -1, 2, 5, -2, -21].map(relativeWeek)).toEqual([
      'эта неделя',
      'следующая неделя',
      'прошлая неделя',
      'через 2 недели',
      'через 5 недель',
      '2 недели назад',
      '21 неделю назад',
    ]);
  });
});
