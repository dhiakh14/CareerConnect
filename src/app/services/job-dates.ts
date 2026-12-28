import { Language } from '../models/career.models';

const DAY_MS = 24 * 60 * 60 * 1000;

/** The ISO date of today, or of another day counted from today. */
export function isoDay(offset = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

/** Days between today and an ISO date. Negative when the date is in the past. */
export function daysUntil(date: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${date}T00:00:00`).getTime() - today.getTime()) / DAY_MS);
}

/** For example "il y a 3 jours", "yesterday" or "dans 2 semaines". */
export function timeAgo(date: string, language: Language): string {
  const days = daysUntil(date);
  const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  return Math.abs(days) < 14 ? format.format(days, 'day') : format.format(Math.round(days / 7), 'week');
}

export function longDate(date: string, language: Language): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(language, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** For example "lun. 4 janv., 10:30". */
export function dateAndTime(value: string, language: Language): string {
  return new Date(value).toLocaleString(language, {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  });
}
