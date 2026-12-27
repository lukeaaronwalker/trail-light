// The Today screen: from a place, an instant and what the location request is doing, to HTML.
// The frame is built once; `todayParts` is what a new minute or a new fix replaces.

import { civilDate, addDays } from '../civilTime';
import type { Fix } from '../location';
import { skyNow, type Crossings, type Night, type SkyNow } from '../sky';
import { dial, moonDisk } from './dial';
import { pin, slidersButton } from './icons';
import { phrases, sunRows, timesTable, type Cell } from './table';
import {
  clockMinute, countdownText, degreesText, moonHeading, moonUpText, phaseText, shownMinute, timeText,
  weekday, zoneFor, type Zone,
} from './words';

export type FixNote = 'finding' | 'off' | 'nofix' | 'unsaved' | null;

const NOTES = { finding: 'finding you…', off: 'location is off', nofix: 'no new fix', unsaved: "can't be saved on this phone" };

export const OUT_OF_RANGE = "Can't work out the sky for this date. Check the phone's clock.";

export function todayFrame(): string {
  return `<div class="screen today">
<h1 class="unseen" tabindex="-1">Today</h1>
<header><button type="button" class="location" data-action="locate" data-part="location"></button>${slidersButton}</header>
<div class="dial" data-part="dial"></div>
<div data-part="moon"></div>
<div data-part="times"></div>
<footer><p>Times assume a flat horizon.<br>Peaks hide the sun sooner.</p><button type="button" class="pill" data-action="planner">Pick a date</button></footer>
</div>`;
}

export function ageText(fixedAt: Date, now: number): string {
  const minutes = Math.floor((now - fixedAt.getTime()) / 60_000);
  if (minutes < 10) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / (24 * 60))}d ago`;
}

function location(fix: Fix, now: number, zone: Zone | null, note: FixNote): string {
  const facts = [
    zone && `<strong>${zone.label}</strong>`,
    `GPS fix ${ageText(fix.fixedAt, now)}`,
    note && NOTES[note],
  ].filter(Boolean);
  return `${pin}<span><span>${degreesText(fix.latitude, fix.longitude)}</span> <span class="facts">${facts.join(' · ')}</span></span>`;
}

/** What the middle of the dial says. */
export function center(sky: SkyNow, now: number, timeZone: string, zone: Zone): [string, string, string] {
  const { isUp, until } = sky.sun;
  if (!until) {
    return [isUp ? 'Sun is up' : 'Sun is down', isUp ? 'No sunset' : 'No sunrise', 'in the next 48 hours'];
  }
  const left = countdownText(until, now) ?? 'under 1m';
  const at = timeText(until, timeZone, zone);
  return isUp ? ['Daylight left', left, `Sunset ${at}`] : ['Sunrise in', left, at];
}

/** After dark, with no dusk left and a dawn ahead, what is coming is a list; otherwise the table. */
export function showsList(sky: SkyNow, now: number): boolean {
  const ahead = (crossed: Crossings, way: 'rises' | 'sets') =>
    crossed.state === 'crosses' && crossed[way].some((at) => shownMinute(at) >= clockMinute(now));
  const levels = Object.values(sky.night.sun);
  return !sky.sun.isUp
    && !levels.some((level) => ahead(level, 'sets'))
    && levels.some((level) => ahead(level, 'rises'));
}

const EVENTS = [
  { crossed: (n: Night) => n.moon, way: 'rises', name: 'Moon rises', level: '', dot: 'moon' },
  { crossed: (n: Night) => n.moon, way: 'sets', name: 'Moon sets', level: '', dot: 'moon' },
  { crossed: (n: Night) => n.sun.astronomical, way: 'rises', name: 'Dark ends', level: 'astronomical', dot: 'astro' },
  { crossed: (n: Night) => n.sun.nautical, way: 'rises', name: 'Horizon back', level: 'nautical', dot: 'nautical' },
  { crossed: (n: Night) => n.sun.civil, way: 'rises', name: 'First light', level: 'civil', dot: 'civil' },
  { crossed: (n: Night) => n.sun.horizon, way: 'rises', name: 'Sunrise', level: '', dot: 'left' },
] as const;

function list(night: Night, now: number, timeZone: string, zone: Zone): string {
  // A time here is on the evening's date or the next; only one beyond that needs its weekday.
  const morning = addDays(night.date, 1);
  const items = EVENTS.flatMap((event) => {
    const crossed = event.crossed(night);
    if (crossed.state !== 'crosses') return [];
    return crossed[event.way].flatMap((at) => {
      const left = countdownText(at, now);
      if (left === null) return [];
      const date = civilDate(timeZone, shownMinute(at)) === night.date ? night.date : morning;
      const sub = event.level && ` <small>${event.level}</small>`;
      return [{
        at: at.getTime(),
        html: `<li${event.name === 'Sunrise' ? ' class="sunrise"' : ''}><i class="dot ${event.dot}"></i><span class="name">${event.name}${sub}</span> <b>${timeText(at, timeZone, zone, date)}</b> <span class="in">${left}</span></li>`,
      }];
    });
  }).sort((a, b) => a.at - b.at);
  return `<ul class="upcoming" aria-label="Still ahead">${items.map((item) => item.html).join('')}</ul>`;
}

function table(night: Night, now: number, timeZone: string, zone: Zone): string {
  const evening = night.date;
  const morning = addDays(evening, 1);
  const head = civilDate(timeZone, now) === evening ? 'This evening' : `${weekday(evening)} evening`;
  const cell = (at: Date | undefined, date: string): Cell => {
    if (!at) return { time: 'none' };
    const left = countdownText(at, now);
    return { time: timeText(at, timeZone, zone, date), note: left === null ? 'passed' : `in ${left}` };
  };
  const names = [
    ['Sunset / sunrise', ''],
    ['Last / first light', 'civil'],
    ['Horizon gone / back', 'nautical'],
    ['Full dark starts / ends', 'astronomical'],
  ] as const;
  return timesTable(
    [head, `${weekday(morning)} morning`],
    sunRows(night).map((row, i) => ({
      name: names[i]![0],
      sub: names[i]![1],
      dot: row.dot,
      cells: row.crossed.state === 'crosses'
        ? [cell(row.crossed.sets[0], evening), cell(row.crossed.rises.at(-1), morning)]
        : phrases(i, row.crossed.state),
    })),
  );
}

/** The changing parts of Today, or null when the clock is outside the years the sky covers. */
export function todayParts(fix: Fix, now: number, note: FixNote): Record<string, string> {
  let sky: SkyNow;
  try {
    sky = skyNow(fix, new Date(now));
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { location: location(fix, now, null, note), dial: `<p class="message">${OUT_OF_RANGE}</p>`, moon: '', times: '' };
  }
  const { night } = sky;
  const { timeZone } = fix;
  const zone = zoneFor(timeZone, night);
  const [above, big, below] = center(sky, now, timeZone, zone);
  return {
    location: location(fix, now, zone, note),
    dial: dial(timeZone, night, sky.sun, now, zone)
      + `<div class="center"><span>${above}</span> <strong${big.startsWith('No ') ? ' class="words"' : ''}>${big}</strong> <span>${below}</span></div>`,
    moon: `<div class="moon-row">${moonDisk(night, fix.latitude)}<div><h2>${moonHeading(night, now, timeZone, zone)}</h2>`
      + `<p>${phaseText(night)}</p><p>${moonUpText(night, timeZone, zone)}</p></div></div>`,
    times: showsList(sky, now) ? list(night, now, timeZone, zone) : table(night, now, timeZone, zone),
  };
}
