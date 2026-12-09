/**
 * Computes current ISO week label and Monday–Sunday date range dynamically.
 */
export function getCurrentWeekDefaults(now: Date = new Date()): {
  weekLabel: string;
  dateRange: string;
} {
  const utc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = utc.getUTCDay() || 7; // Monday = 1, Sunday = 7

  // ISO week calculation
  const thursday = new Date(utc);
  thursday.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  const isoYear = thursday.getUTCFullYear();

  const monday = new Date(utc);
  monday.setUTCDate(utc.getUTCDate() - (dayNum - 1));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  const fmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const range = `${fmt.format(monday)} – ${fmt.format(sunday)}, ${sunday.getUTCFullYear()}`;

  return {
    weekLabel: `Week ${String(weekNo).padStart(2, '0')} · ${isoYear}`,
    dateRange: range,
  };
}
