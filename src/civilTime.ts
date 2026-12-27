// Calendar arithmetic in a named time zone, and the checks on a place, date and zone. Everything
// goes through Intl, so the machine's own zone never enters an answer. Dates a zone skipped
// entirely are not handled.

import type { CivilDate, Place } from './sky';

const HOUR = 3_600_000;
const FIRST_DATE = '1951-01-01';
export const LAST_DATE = '2099-12-31';

// Building a formatter costs far more than using one.
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let found = formatters.get(timeZone);
  if (!found) {
    found = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    formatters.set(timeZone, found);
  }
  return found;
}

/** The zone's wall clock at an instant, as 'YYYY-MM-DDTHH:mm:ss'. */
function wallClock(timeZone: string, ms: number): string {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const { type, value } of formatter(timeZone).formatToParts(ms)) parts[type] = value;
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

/** How far ahead of UTC the zone's clocks are at an instant. */
export function offsetHours(timeZone: string, ms: number): number {
  const second = Math.floor(ms / 1000) * 1000;
  return (Date.parse(`${wallClock(timeZone, second)}Z`) - second) / HOUR;
}

export function civilDate(timeZone: string, ms: number): CivilDate {
  return wallClock(timeZone, ms).slice(0, 10);
}

export function addDays(date: CivilDate, days: number): CivilDate {
  return new Date(Date.parse(date) + days * 24 * HOUR).toISOString().slice(0, 10);
}

/** The first instant of a date in a zone, which need not be midnight: some clocks jump over it. */
export function startOfDay(timeZone: string, date: CivilDate): number {
  const midnightUtc = Date.parse(date);
  const reached = (ms: number) => civilDate(timeZone, ms) >= date;

  // Midnight under the offset before and after any nearby clock change. A midnight that happens
  // twice yields the earlier one.
  const midnights = [-36, 36]
    .map((hours) => {
      const sample = midnightUtc + hours * HOUR;
      return midnightUtc - (Date.parse(`${wallClock(timeZone, sample)}Z`) - sample);
    })
    .filter((ms) => reached(ms) && !reached(ms - 1));
  if (midnights.length > 0) return Math.min(...midnights);

  // No midnight that day: find the instant the clock jumps into the date.
  let before = midnightUtc - 36 * HOUR;
  let after = midnightUtc + 36 * HOUR;
  while (after - before > 1) {
    const middle = Math.floor((before + after) / 2);
    if (reached(middle)) after = middle;
    else before = middle;
  }
  return after;
}

function isTimeZone(timeZone: unknown): timeZone is string {
  // Intl reads an absent zone as the machine's own, so only a string may reach it.
  if (typeof timeZone !== 'string') return false;
  try {
    formatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

function isDegrees(value: unknown, limit: number): boolean {
  return typeof value === 'number' && Math.abs(value) <= limit;
}

export function assertPlace(place: Place): void {
  const { latitude, longitude, timeZone } = place;
  if (!isDegrees(latitude, 90)) throw new RangeError(`latitude must be -90 to 90, not ${latitude}`);
  if (!isDegrees(longitude, 180)) throw new RangeError(`longitude must be -180 to 180, not ${longitude}`);
  if (!isTimeZone(timeZone)) throw new RangeError(`timeZone is not a known time zone: ${timeZone}`);
}

export function assertDate(date: CivilDate, name: string): void {
  const real = /^\d{4}-\d{2}-\d{2}$/.test(date)
    && !Number.isNaN(Date.parse(date))
    && addDays(date, 0) === date; // Date.parse rolls 02-30 over into March
  if (!real || date < FIRST_DATE || date > LAST_DATE) {
    throw new RangeError(`${name} must be a date from ${FIRST_DATE} to ${LAST_DATE} as YYYY-MM-DD, not ${date}`);
  }
}
