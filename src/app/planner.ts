// The planner: a month of small dials and the chosen night's figures. A date here means the night
// that begins that evening. Nothing is pending: the month is calculated when it is asked for.

import { addDays, assertDate, civilDate, LAST_DATE } from '../civilTime';
import type { Fix } from '../location';
import { skyDay, skyDays, skyNow, type CivilDate, type Night, type SkyDay } from '../sky';
import { moonDisk, smallDial } from './dial';
import { chevron } from './icons';
import { phrases, sunRows, timesTable, type Cell } from './table';
import { OUT_OF_RANGE } from './today';
import {
  dateText, lengthText, percentLit, timeText, totalMs, weekday, zoneFor, type Zone,
} from './words';

export function isPlannable(date: string): boolean {
  try {
    assertDate(date, 'date');
    return true;
  } catch {
    return false;
  }
}

/** A month earlier or later, on the same day or the month's last; null beyond the range. */
export function moveMonth(date: CivilDate, by: -1 | 1): CivilDate | null {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(year, month - 1 + by + 1, 0)).getUTCDate();
  const moved = new Date(Date.UTC(year, month - 1 + by, Math.min(day, last))).toISOString().slice(0, 10);
  return isPlannable(moved) ? moved : null;
}

/** Today's date at the place, or null when the clock is outside the years the sky covers. */
export function todayAt(fix: Fix, now: number): CivilDate | null {
  try {
    return skyNow(fix, new Date(now)).date;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return null;
  }
}

export function plannerFrame(): string {
  return `<div class="screen planner">
<header><button type="button" class="back" data-action="today">${chevron(-1)}Today</button>
<div class="months"><button type="button" class="arrow" data-action="month" data-by="-1" aria-label="Previous month">${chevron(-1)}</button>
<div class="month"><h1 tabindex="-1" data-part="title"></h1><input type="date" min="1951-01-01" max="${LAST_DATE}" aria-label="Choose a date"></div>
<button type="button" class="arrow" data-action="month" data-by="1" aria-label="Next month">${chevron(1)}</button></div></header>
<div data-part="grid"></div>
<div data-part="night"></div>
</div>`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** '2026-10-20' in words for a day's button: 'Tue, Oct 20. 7h 41m of moonlight, 74% lit' */
export function dayLabel(night: Night): string {
  const day = dateText(night.date, { weekday: 'short', month: 'short', day: 'numeric' });
  const length = lengthText(totalMs(night.moonlit));
  return `${day}. ${length === 'none' ? 'No' : `${length} of`} moonlight, ${percentLit(night)}`;
}

function grid(fix: Fix, days: SkyDay[], chosen: CivilDate, today: CivilDate): string {
  const lead = new Date(days[0]!.date).getUTCDay();
  const cells = days.map(({ date, night }, i) => {
    const marks = `aria-pressed="${date === chosen}"${date === today ? ' aria-current="date"' : ''}`;
    const column = i === 0 ? ` style="grid-column-start:${lead + 1}"` : '';
    return `<button type="button" class="day" data-action="day" data-date="${date}" aria-label="${dayLabel(night)}" ${marks}${column}>`
      + `${smallDial(fix.timeZone, night)}<span>${i + 1}</span></button>`;
  });
  return `<div class="weekdays" aria-hidden="true">${WEEKDAYS.map((d) => `<span>${d}</span>`).join('')}</div>`
    + `<div class="days">${cells.join('')}</div>`
    + '<p class="key">Outer ring: day and night. Inner arc: moon up at night, thicker when it is fuller.</p>';
}

function nightDetail(fix: Fix, { night, daylight }: SkyDay): string {
  const { timeZone } = fix;
  const zone: Zone = zoneFor(timeZone, night);
  const evening = night.date;
  const morning = addDays(evening, 1);
  const moonlit = totalMs(night.moonlit);
  // Rounded before subtracting, so moonlight and moonless dark add up to the dark shown.
  const minutes = (ms: number) => Math.round(ms / 60_000) * 60_000;
  const cell = (at: Date | undefined, date: string): Cell =>
    ({ time: at ? timeText(at, timeZone, zone, date) : 'none' });
  const names = ['Sunset / sunrise', 'Civil twilight', 'Nautical twilight', 'Astronomical'];
  const rows = sunRows(night).map((row, i) => ({
    name: names[i]!,
    dot: row.dot,
    cells: row.crossed.state === 'crosses'
      ? [cell(row.crossed.sets[0], evening), cell(row.crossed.rises.at(-1), morning)]
      : phrases(i, row.crossed.state),
  }));
  const facts = [
    ['Moonlight', `${lengthText(moonlit)}, ${percentLit(night)}`],
    ['Moonless dark', lengthText(minutes(totalMs(night.dark)) - minutes(moonlit))],
    ['Daylight', lengthText(totalMs(daylight))],
  ];
  return `<h2>Night of ${dateText(evening, { weekday: 'short', month: 'short', day: 'numeric' })}</h2>`
    + `<p class="zone">${zone.label}</p>`
    + `<div class="facts-row">${moonDisk(night, fix.latitude)}<dl>${facts.map(([term, value]) => `<dt>${term}</dt> <dd>${value}</dd>`).join('')}</dl></div>`
    + timesTable([`${weekday(evening)} evening`, `${weekday(morning)} morning`], rows);
}

// A month is some thirty skies, so it is kept until the place, month or marks change.
let drawn = { key: '', grid: '' };

export function plannerParts(fix: Fix, chosen: CivilDate, now: number): Record<string, string> {
  const title = `<span>${dateText(chosen, { month: 'long', year: 'numeric' })}</span>`;
  const today = todayAt(fix, now);
  if (!today) return { title, grid: `<p class="message">${OUT_OF_RANGE}</p>`, night: '' };
  const first = `${chosen.slice(0, 7)}-01`;
  const key = JSON.stringify([fix.latitude, fix.longitude, fix.timeZone, chosen, today]);
  if (drawn.key !== key) {
    const [year, month] = chosen.split('-').map(Number) as [number, number];
    const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
    drawn = { key, grid: grid(fix, skyDays(fix, first, count), chosen, today) };
  }
  return { title, grid: drawn.grid, night: nightDetail(fix, skyDay(fix, chosen)) };
}
