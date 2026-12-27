/** A calendar day in the *device's local* timezone, as `YYYY-MM-DD`. */
export type DayKey = string;

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function toDayKey(d: Date): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(): DayKey {
  return toDayKey(new Date());
}

export function fromDayKey(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d); // local midnight, so no UTC drift
}

export function isDayKey(value: unknown): value is DayKey {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Milliseconds until the next local midnight. A small cushion is added so the
 * timer never fires a hair *before* the date has actually ticked over.
 */
export function msUntilNextMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1, 0);
  return Math.max(1000, next.getTime() - now.getTime());
}

/** "Friday, Aug 22" — or "Today" / "Yesterday" when that reads better. */
export function describeDay(key: DayKey, today: DayKey = todayKey()): string {
  if (key === today) return 'Today';
  const d = fromDayKey(key);
  const yesterday = new Date(fromDayKey(today));
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === toDayKey(yesterday)) return 'Yesterday';
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

/** "9:41 AM", in the device's local time. */
export function formatTime(ms: number): string {
  const d = new Date(ms);
  const hour24 = d.getHours();
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const ampm = hour24 < 12 ? 'AM' : 'PM';
  return `${hour}:${pad(d.getMinutes())} ${ampm}`;
}

export function longDate(key: DayKey): string {
  const d = fromDayKey(key);
  return `${WEEKDAYS_LONG[d.getDay()]}, ${MONTHS_LONG[d.getMonth()]} ${d.getDate()}`;
}

/** How many days `key` is before `today`; negative when it's after. */
export function daysBefore(key: DayKey, today: DayKey): number {
  // Rounded: a day is an hour short or long when the clocks change.
  return Math.round((fromDayKey(today).getTime() - fromDayKey(key).getTime()) / 86_400_000);
}

/**
 * A day's name on the main screen: "Today", "Yesterday", "Thursday", then
 * "Dec 14" from a week back, with the year once it could be next December's.
 */
export function dayTitle(key: DayKey, today: DayKey): string {
  const back = daysBefore(key, today);
  if (back === 0) return 'Today';
  if (back === 1) return 'Yesterday';
  if (back > 1 && back < 7) return WEEKDAYS_LONG[fromDayKey(key).getDay()];
  return back < 300 ? shortDate(key) : `${shortDate(key)}, ${key.slice(0, 4)}`;
}

/** The same, as it reads after "Add to": "today", "yesterday", "Thursday", "Dec 14". */
export function toDayPhrase(key: DayKey, today: DayKey): string {
  const title = dayTitle(key, today);
  return daysBefore(key, today) >= 0 && daysBefore(key, today) < 2 ? title.toLowerCase() : title;
}

/** The day `days` after `key` (negative for before), in local time. */
export function addDays(key: DayKey, days: number): DayKey {
  const d = fromDayKey(key);
  d.setDate(d.getDate() + days);
  return toDayKey(d);
}

/** "Sep 13". */
export function shortDate(key: DayKey): string {
  const d = fromDayKey(key);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function monthLabel(year: number, month: number): string {
  return `${MONTHS_LONG[month]} ${year}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}
