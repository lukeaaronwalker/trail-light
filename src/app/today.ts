// The Today screen: from a place, an instant and what the location request is doing, to HTML.
// The frame is built once; `todayParts` is what a new minute or a new fix replaces.

import { civilDate, addDays } from '../civilTime';
import { isEntered, type Located, type Spot } from '../location';
import { skyNow, type Crossings, type Level, type Night, type SkyNow } from '../sky';
import { dial, moonDisk } from './dial';
import { bar, button, settingsButton } from './controls';
import { pencil, pin, target } from './icons';
import { LEVELS, levelNames, sunTable } from './table';
import {
  ageText, clockMinute, countdownText, degreesText, moonHeading, moonUpText, phaseText, shownMinute,
  timeText, weekday, zoneFor, type Zone,
} from './words';

export type FixNote = 'finding' | 'off' | 'nofix' | 'unsaved' | null;

const NOTES = { finding: 'finding you…', off: 'location is off', nofix: 'no new fix', unsaved: "can't be saved on this phone" };

export const OUT_OF_RANGE = "Can't work out the sky for this date. Check the phone's clock.";

export function todayFrame(): string {
  return `<div class="screen today">
<h1 class="unseen" tabindex="-1">Today</h1>
<header><button type="button" class="location" data-action="enter" data-part="location"></button></header>
<div class="dial" data-part="dial"></div>
<div data-part="moon"></div>
<div class="times"><div data-part="times"></div><p class="horizon">Times assume a flat horizon. Peaks hide the sun sooner.</p></div>
${bar([
    button({ action: 'locate', kind: 'filled', look: 'locate-button', icon: target, label: '<span data-part="locate-label">Update GPS</span>' }),
    button({ action: 'planner', label: 'Pick a date' }),
    settingsButton,
  ])}
</div>`;
}

/** The place to show once a request has answered, and what its line then adds. */
export function afterRequest(current: Spot | null, found: Located): { fix: Spot | null; note: FixNote } {
  if (found.state === 'current') return { fix: found.fix, note: found.saved ? null : 'unsaved' };
  // A failure never takes a place off the screen, even for a newer saved one.
  return {
    fix: current ?? (found.state === 'saved' ? found.fix : null),
    note: found.reason === 'denied' ? 'off' : 'nofix',
  };
}

interface Fact { html: string; look?: string }

/** Facts that a narrow line may part, though none is parted within unless it is too long alone. */
export const factsHtml = (facts: Fact[]): string => facts.map(({ html, look }, i) => {
  const body = look ? `<span class="${look}">${html}</span>` : html;
  // The separator stays with the fact before it, so no line starts with one.
  return `<span class="fact">${body}${i < facts.length - 1 ? ' ·' : ''}</span>`;
}).join(' ');

/** The zone, where there is one to name, and how old the fix is or that there was none. */
export function fixFacts(spot: Spot, now: number, zone: Zone | null): Fact[] {
  const age = isEntered(spot) ? { text: 'Entered by hand', old: true } : ageText(spot.fixedAt, now);
  return [
    ...(zone ? [{ html: `<strong>${zone.label}</strong>` }] : []),
    { html: age.text, look: age.old ? 'old' : '' },
  ];
}

function location(fix: Spot, now: number, zone: Zone | null, note: FixNote): string {
  const facts = [...fixFacts(fix, now, zone), ...(note ? [{ html: NOTES[note] }] : [])];
  return `${pin}<span><span>${degreesText(fix.latitude, fix.longitude)}</span> <span class="facts">${factsHtml(facts)}</span></span>${pencil}`;
}

/** What the middle of the dial says, counting to the focus's next dusk or dawn. */
export function center(
  sky: SkyNow, now: number, timeZone: string, zone: Zone, focus: Level = 'horizon',
): [string, string, string] {
  const names = levelNames(focus);
  const { isUp, until } = sky.levels[focus];
  if (!until) {
    const missing = focus === 'horizon' ? (isUp ? 'sunset' : 'sunrise') : (isUp ? 'dusk' : 'dawn');
    return [isUp ? names.above : names.below, `No ${missing}`, 'in the next 48 hours'];
  }
  const left = countdownText(until, now) ?? 'under 1m';
  // A day or more off, the clock time alone would read as the next one.
  const far = shownMinute(until) - clockMinute(now) >= 24 * 3_600_000;
  const at = timeText(until, timeZone, zone, far ? civilDate(timeZone, now) : undefined);
  if (!isUp) return [`${names.dawn} in`, left, at];
  // A twilight's name is in the first line.
  if (focus !== 'horizon') return [`${names.dusk} in`, left, at];
  // With a zone's name to carry there is no room for "Sunset", which the heading implies.
  return ['Daylight left', left, zone.suffix(until.getTime()) ? at : `Sunset ${at}`];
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

/** What the list can hold: the moon both ways, and each level's dawn, deepest first. */
const EVENTS = [
  { crossed: (n: Night) => n.moon, way: 'rises', name: 'Moon rises', sub: '', dot: 'moon' },
  { crossed: (n: Night) => n.moon, way: 'sets', name: 'Moon sets', sub: '', dot: 'moon' },
  ...[...LEVELS].reverse().map(({ level, dawn, sub, dot }) => (
    { crossed: (n: Night) => n.sun[level], way: 'rises' as const, name: dawn, sub, dot })),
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
      const sub = event.sub && ` <small>${event.sub}</small>`;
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
  return sunTable(night, [head, `${weekday(morning)} morning`], [evening, morning], (at, date) => {
    const left = countdownText(at, now);
    return { time: timeText(at, timeZone, zone, date), note: left === null ? 'passed' : `in ${left}` };
  });
}

/** The changing parts of Today, or null when the clock is outside the years the sky covers. */
export function todayParts(fix: Spot, now: number, note: FixNote, focus: Level = 'horizon'): Record<string, string> {
  const label = note === 'finding' ? 'Finding…' : 'Update GPS';
  let sky: SkyNow;
  try {
    sky = skyNow(fix, new Date(now));
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { 'locate-label': label, location: location(fix, now, null, note), dial: `<p class="message">${OUT_OF_RANGE}</p>`, moon: '', times: '' };
  }
  const { night } = sky;
  const { timeZone } = fix;
  const zone = zoneFor(timeZone, night);
  const [above, big, below] = center(sky, now, timeZone, zone, focus);
  const none = big.startsWith('No ');
  const size = none ? 'words' : /\d\dh/.test(big) ? 'long' : '';
  return {
    'locate-label': label,
    location: location(fix, now, zone, note),
    dial: dial(timeZone, night, sky.sun, now, zone, focus)
      + `<div class="center"><span>${above}</span> <strong class="${size}">${big}</strong> <span${none ? ' class="span-of"' : ''}>${below}</span></div>`,
    moon: `<div class="moon-row">${moonDisk(night, fix.latitude)}<div><h2>${moonHeading(night, now, timeZone, zone)}</h2>`
      + `<p>${phaseText(night)}</p><p>${moonUpText(night, timeZone, zone)}</p></div></div>`,
    times: showsList(sky, now) ? list(night, now, timeZone, zone) : table(night, now, timeZone, zone),
  };
}
