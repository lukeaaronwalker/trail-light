// The planner: a month of small dials and the chosen day's figures. A date's sun is its own morning and
// evening; its moon is that of the night that begins that evening, the one spent there. Nothing is pending: the month is calculated when it is asked for.

import { assertDate, LAST_DATE } from '../civilTime';
import { isEntered, type Spot } from '../location';
import { skyDays, skyNow, type CivilDate, type Night, type SkyDay } from '../sky';
import { factsHtml, fixFacts, header, moonRow, OUT_OF_RANGE } from './blocks';
import { bar, button } from './controls';
import { smallDial } from './dial';
import { chevron, downArrow } from './icons';
import { daytimeTable } from './table';
import {
  dateText, degreesText, lengthText, moonTotal, percentLit, timeText, totalMs, weekday, zoneFor,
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
export function todayAt(spot: Spot, now: number): CivilDate | null {
  try {
    return skyNow(spot, new Date(now)).date;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return null;
  }
}

const toToday = button({ action: 'today', icon: chevron(-1), label: 'Today' });

const arrow = (by: -1 | 1, name: string) =>
  button({ action: 'month', look: 'arrow', icon: chevron(by), name, data: { by: String(by) } });

export function plannerFrame(): string {
  return `<div class="screen planner">
${header(`<div class="month"><h1 tabindex="-1" data-part="title"></h1><input type="date" min="1951-01-01" max="${LAST_DATE}" aria-label="Choose a date"></div>`)}
<div data-part="grid"></div>
<div data-part="day"></div>
${bar([`<div class="arrows">${arrow(-1, 'Previous month')}${arrow(1, 'Next month')}</div>`, toToday])}
</div>`;
}

/** With the clock outside the years the sky covers there is no month to show or choose. */
export function wrongClockFrame(): string {
  return `<div class="screen planner">
<h1 class="unseen" tabindex="-1">Planner</h1>
<p class="message">${OUT_OF_RANGE}</p>
${bar([toToday])}
</div>`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** '2026-10-20' in words for a day's button: 'Tue, Oct 20. 7h 41m of moonlight, 74% lit' */
export function dayLabel(night: Night): string {
  const day = dateText(night.date, { weekday: 'short', month: 'short', day: 'numeric' });
  const length = lengthText(totalMs(night.moonlit));
  return `${day}. ${length === 'none' ? 'No' : `${length} of`} moonlight, ${percentLit(night)}`;
}

function grid(timeZone: string, days: SkyDay[]): string {
  const lead = new Date(days[0]!.date).getUTCDay();
  const cells = days.map((day, i) => {
    const { date, night } = day;
    const column = i === 0 ? ` style="grid-column-start:${lead + 1}"` : '';
    return `<button type="button" class="day" data-action="day" data-date="${date}" aria-label="${dayLabel(night)}" aria-pressed="false"${column}>`
      + `${smallDial(timeZone, day)}<span>${i + 1}</span></button>`;
  });
  return `<div class="weekdays" aria-hidden="true">${WEEKDAYS.map((d) => `<span>${d}</span>`).join('')}</div>`
    + `<div class="days" style="--weeks:${Math.ceil((lead + days.length) / 7)}">${cells.join('')}</div>`;
}

/** Marks the chosen day and today on a month as drawn, so neither redraws it. */
export function markDays(root: ParentNode, chosen: CivilDate, today: CivilDate): void {
  for (const day of root.querySelectorAll<HTMLElement>('.day')) {
    day.setAttribute('aria-pressed', String(day.dataset.date === chosen));
    if (day.dataset.date === today) day.setAttribute('aria-current', 'date');
    else day.removeAttribute('aria-current');
  }
}

function dayDetail(spot: Spot, day: SkyDay, now: number): string {
  const { timeZone } = spot;
  const { date, night } = day;
  // One zone for all that is shown, from this morning to the end of the night that follows.
  const zone = zoneFor(timeZone, { start: day.daytime.start, end: night.end });
  const when = `${weekday(date)} night`;
  // Rounded before subtracting, so moonlight and the rest add up to the dark shown.
  const minutes = (ms: number) => Math.round(ms / 60_000) * 60_000;
  const moonless = minutes(totalMs(night.dark)) - minutes(totalMs(night.moonlit));
  return `<h2>${dateText(date, { weekday: 'short', month: 'short', day: 'numeric' })}</h2>`
    // A typed place is never called where the phone is.
    + `<div class="where"><p>${isEntered(spot) ? '<span class="fact">At</span>' : '<span class="fact">At your location,</span>'} <span class="fact">${degreesText(spot.latitude, spot.longitude)}</span></p>`
    + `<p>${factsHtml(fixFacts(spot, now, zone))}</p></div>`
    + daytimeTable(day, (at) => timeText(at, timeZone, zone, date))
    + moonRow({
      night, spot, zone, when, heading: moonTotal(night, when),
      more: night.dark.length ? [`Dark without moon: ${lengthText(moonless)}`] : [],
    });
}

// A month is some thirty skies, so it is kept until the place or the month changes.
let drawn = { key: '', days: [] as SkyDay[], grid: '' };

/** `chosen` and the clock must both be within the years the sky covers. */
export function plannerParts(spot: Spot, chosen: CivilDate, now: number): Record<string, string> {
  const title = `<span>${dateText(chosen, { month: 'long', year: 'numeric' })}</span>${downArrow}`;
  const month = chosen.slice(0, 7);
  const key = JSON.stringify([spot.latitude, spot.longitude, spot.timeZone, month]);
  if (drawn.key !== key) {
    const [year, number] = month.split('-').map(Number) as [number, number];
    const days = skyDays(spot, `${month}-01`, new Date(Date.UTC(year, number, 0)).getUTCDate());
    drawn = { key, days, grid: grid(spot.timeZone, days) };
  }
  return { title, grid: drawn.grid, day: dayDetail(spot, drawn.days[Number(chosen.slice(8)) - 1]!, now) };
}
