// Every phrase the screens show: clock times, lengths, countdowns, zone labels and the moon's
// sentences. Pure functions of instants and a zone. It reads no clock and calculates no sky.

import { civilDate } from '../civilTime';
import { above, type CivilDate, type Interval, type Night, type PhaseName } from '../sky';

const MINUTE = 60_000;

/** The minute an instant is shown as: the nearest one, as almanacs print times. */
export const shownMinute = (at: Date): number => Math.round(at.getTime() / MINUTE) * MINUTE;
/** The minute a clock reads at an instant. */
export const clockMinute = (ms: number): number => Math.floor(ms / MINUTE) * MINUTE;

const formatters = new Map<string, Intl.DateTimeFormat>();

function format(options: Intl.DateTimeFormatOptions, ms: number): string {
  const key = JSON.stringify(options);
  let found = formatters.get(key);
  if (!found) formatters.set(key, found = new Intl.DateTimeFormat('en-US', options));
  // Newer engines put a narrow space before AM and PM.
  return found.format(ms).replace(/\u202f/g, ' ');
}

/** '5:46 PM' */
export function clockText(timeZone: string, ms: number): string {
  return format({ timeZone, hour: 'numeric', minute: '2-digit' }, ms);
}

/** A calendar date, which belongs to no zone. */
export function dateText(date: CivilDate, options: Intl.DateTimeFormatOptions): string {
  return format({ timeZone: 'UTC', ...options }, Date.parse(date));
}

export const weekday = (date: CivilDate): string => dateText(date, { weekday: 'short' });

export const degreesText = (latitude: number, longitude: number): string =>
  `${Math.abs(latitude).toFixed(3)}° ${latitude < 0 ? 'S' : 'N'}, `
  + `${Math.abs(longitude).toFixed(3)}° ${longitude < 0 ? 'W' : 'E'}`;

function zoneName(timeZone: string, ms: number, timeZoneName: 'short' | 'long' | 'shortOffset'): string {
  const key = `${timeZone} ${timeZoneName}`;
  let found = formatters.get(key);
  if (!found) formatters.set(key, found = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName }));
  return found.formatToParts(ms).find((part) => part.type === 'timeZoneName')!.value;
}

/** 'UTC−7', 'UTC+5:45' */
export function offsetText(timeZone: string, ms: number): string {
  const offset = zoneName(timeZone, ms, 'shortOffset').replace('GMT', '').replace('-', '−');
  return `UTC${offset || '+0'}`;
}

/** The zone's abbreviation, unless US English only has an offset for it. */
function abbreviation(timeZone: string, ms: number): string | null {
  const short = zoneName(timeZone, ms, 'short');
  return /^GMT[+-]/.test(short) ? null : short;
}

/** The zone as it is presented for a night, and what each time then carries, if anything. */
export interface Zone {
  label: string;
  suffix: (ms: number) => string; // empty unless the clocks change within the night
}

export function zoneFor(timeZone: string, { start, end }: Interval): Zone {
  const labelAt = (ms: number) =>
    `${abbreviation(timeZone, ms) ?? zoneName(timeZone, ms, 'long')}, ${offsetText(timeZone, ms)}`;
  const first = labelAt(start.getTime());
  const last = labelAt(end.getTime());
  if (first === last) return { label: first, suffix: () => '' };
  return {
    label: `${first}, then ${last}`,
    suffix: (ms) => ` ${abbreviation(timeZone, ms) ?? offsetText(timeZone, ms)}`,
  };
}

/** An event's time, with the weekday when it is not on the date its column or list implies. */
export function timeText(at: Date, timeZone: string, zone: Zone, date?: CivilDate): string {
  const ms = shownMinute(at);
  const actual = civilDate(timeZone, ms);
  const day = date === undefined || actual === date ? '' : ` ${weekday(actual)}`;
  return clockText(timeZone, ms) + zone.suffix(ms) + day;
}

/** '46m', '7h 41m', '24h 0m' or 'none' */
export function lengthText(ms: number): string {
  const minutes = Math.round(ms / MINUTE);
  if (minutes <= 0) return 'none';
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

/** Real time from the clock's minute to the event's shown one; null once it has passed. */
export function countdownText(at: Date, now: number): string | null {
  const left = shownMinute(at) - clockMinute(now);
  if (left < 0) return null;
  return left === 0 ? 'under 1m' : lengthText(left);
}

export const totalMs = (intervals: Interval[]): number =>
  intervals.reduce((sum, i) => sum + i.end.getTime() - i.start.getTime(), 0);

const PHASES: Record<PhaseName, string> = {
  new: 'New moon', waxingCrescent: 'Waxing crescent', firstQuarter: 'First quarter',
  waxingGibbous: 'Waxing gibbous', full: 'Full moon', waningGibbous: 'Waning gibbous',
  lastQuarter: 'Last quarter', waningCrescent: 'Waning crescent',
};

export const percentLit = ({ phase }: Night): string => `${Math.round(phase.illuminated * 100)}% lit`;
export const phaseText = (night: Night): string => `${PHASES[night.phase.name]}, ${percentLit(night)}`;

/** '7h 41m of moonlight' or 'No moonlight', which a few seconds of it also is. */
export function moonlightText(night: Night): string {
  const length = lengthText(totalMs(night.moonlit));
  return length === 'none' ? 'No moonlight' : `${length} of moonlight`;
}

/** A night's whole moonlight. `when` names the night in a sentence. */
export function moonTotal(night: Night, when: string): string {
  return night.dark.length ? `${moonlightText(night)} ${when}` : `It doesn't get dark ${when}`;
}

/** How much moonlight is in question right now. */
export function moonHeading(night: Night, now: number, timeZone: string, zone: Zone): string {
  const [dusk] = night.dark;
  const minute = clockMinute(now);
  if (!dusk || !night.moonlit.length || minute < shownMinute(dusk.start)) return moonTotal(night, 'tonight');
  const stretch = night.moonlit.find((i) => shownMinute(i.end) > Math.max(minute, shownMinute(i.start)));
  if (!stretch) return 'No more moonlight tonight';
  if (shownMinute(stretch.start) <= minute) {
    return `Moonlight for ${lengthText(shownMinute(stretch.end) - minute)} more`;
  }
  return `Moonlight from ${timeText(stretch.start, timeZone, zone)} `
    + `for ${lengthText(shownMinute(stretch.end) - shownMinute(stretch.start))}`;
}

/**
 * When the moon is up within the night's window: the stretches that reach the dark, if any do. With a
 * `date`, a time on another one says its weekday.
 */
export function moonUpText(night: Night, timeZone: string, zone: Zone, when: string, date?: CivilDate): string {
  const time = (at: Date) => timeText(at, timeZone, zone, date);
  const up = above(night.moon, night);
  const reachingDark = up.filter((u) => night.dark.some((d) => u.start < d.end && u.end > d.start));
  const stretches = (reachingDark.length ? reachingDark : up).map(({ start, end }) => {
    const rose = start.getTime() > night.start.getTime();
    const set = end.getTime() < night.end.getTime();
    if (rose && set) return `${time(start)} to ${time(end)}`;
    if (set) return `until ${time(end)}`;
    return rose ? `from ${time(start)}` : 'all night';
  });
  return stretches.length ? `Up ${stretches.join(', then ')}` : `Doesn't rise ${when}`;
}

const DAY_MINUTES = 24 * 60;

/** The age of a fix, and whether it is too old to pass for where the phone is now. */
export function ageText(fixedAt: Date, now: number): { text: string; old: boolean } {
  const minutes = Math.floor((now - fixedAt.getTime()) / MINUTE);
  // A fix from the future means the clock or the fix is wrong, so its age is anyone's guess.
  if (fixedAt.getTime() - now > 10 * MINUTE) return { text: 'Old GPS fix, age unknown', old: true };
  const age = minutes < 10 ? 'just now'
    : minutes < 60 ? `${minutes}m ago`
      : minutes < 2 * DAY_MINUTES ? `${Math.floor(minutes / 60)}h ago`
        : `${Math.floor(minutes / DAY_MINUTES)}d ago`;
  const old = minutes >= DAY_MINUTES;
  return { text: old ? `Old GPS fix, ${age}` : `GPS fix ${age}`, old };
}
