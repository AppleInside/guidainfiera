import type { AnalyticsRow } from '@workspace/api-client-react';

export function shiftDay(day: string, offset: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function mondayOf(day: string) {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return shiftDay(day, -((weekday + 6) % 7));
}

/** Use daily opening totals, not daily + hourly together (which would double count). */
export function weeklyUsage(rows: AnalyticsRow[], start: string, availableDays: string[]) {
  return Array.from({ length: 7 }, (_, index) => {
    const day = shiftDay(start, index);
    const available = availableDays.includes(day);
    const daily = available ? rows.filter((row) => row.day === day) : [];
    return {
      day, available,
      open: daily.reduce((sum, row) => sum + (row.metric === 'app_open' ? row.count : 0), 0),
      act: daily.reduce((sum, row) => sum + (row.metric === 'hourly_activity' ? row.count : 0), 0),
    };
  });
}
