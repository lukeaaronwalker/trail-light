// What the sun and moon do at a place: by civil day, by daytime (solar midnight to solar midnight),
// by night (solar noon to solar noon) and right now. Pure functions of their arguments: no clock, no
// network, no device zone. Times are for a flat sea-level horizon; terrain and cloud are not
// considered.

import {
  greenwichSiderealTime, moonEvents, moonIllumination, searchMoonPhases, sunEvents,
  sunIsUp, sunPosition, sunTransits, type MoonEventKind, type Observer, type SunEventKind,
} from '@openwaters/almanac';
import { addDays, assertDate, assertPlace, civilDate, LAST_DATE, startOfDay } from './civilTime';

export type CivilDate = string; // 'YYYY-MM-DD', as <input type="date"> gives it
export interface Place { latitude: number; longitude: number; timeZone: string }
export interface Interval { start: Date; end: Date }
export type Crossings = // of one level, within one window
  | { state: 'crosses'; rises: Date[]; sets: Date[] }
  | { state: 'staysAbove' }
  | { state: 'staysBelow' };
export interface SkyWindow {
  date: CivilDate; start: Date; end: Date; // [start, end)
  sun: { horizon: Crossings; civil: Crossings; nautical: Crossings; astronomical: Crossings };
  moon: Crossings;
}
/** `daytime` holds the date's own morning and evening, even where the sun sets after midnight. */
export interface SkyDay extends SkyWindow { daylight: Interval[]; daytime: SkyWindow; night: Night }
export interface Night extends SkyWindow {
  dark: Interval[]; moonlit: Interval[];
  /** `moonlit` for drawing: a stretch that daylight cuts off runs on to moonset, or the next dusk. */
  moonArc: Interval[];
  phase: { name: PhaseName; illuminated: number }; // 0 to 1
}
export type PhaseName =
  | 'new' | 'waxingCrescent' | 'firstQuarter' | 'waxingGibbous'
  | 'full' | 'waningGibbous' | 'lastQuarter' | 'waningCrescent';
export interface UpOrDown { isUp: boolean; until: Date | null } // null: no change within 48 hours
export type Level = keyof SkyWindow['sun'];
/** `levels` says of each level what `sun` says of the horizon, which it is. */
export interface SkyNow { date: CivilDate; sun: UpOrDown; levels: Record<Level, UpOrDown>; moon: UpOrDown; night: Night }

const HOUR = 3_600_000;
const DEG = Math.PI / 180;

const SUN_LEVELS = [
  { level: 'horizon', degrees: null, rise: 'rise', set: 'set' },
  { level: 'civil', degrees: -6, rise: 'civilDawn', set: 'civilDusk' },
  { level: 'nautical', degrees: -12, rise: 'nauticalDawn', set: 'nauticalDusk' },
  { level: 'astronomical', degrees: -18, rise: 'astroDawn', set: 'astroDusk' },
] as const;

export function skyDay(place: Place, date: CivilDate): SkyDay {
  assertPlace(place);
  assertDate(date, 'date');
  const window = skyWindow(
    place, date,
    startOfDay(place.timeZone, date), startOfDay(place.timeZone, addDays(date, 1)),
  );
  const night = nightOf(place, date);
  const { start, end } = daytimeBounds(place, night.start);
  return {
    ...window,
    daylight: above(window.sun.horizon, window),
    daytime: skyWindow(place, date, start.getTime(), end.getTime()),
    night,
  };
}

export function skyDays(place: Place, first: CivilDate, count: number): SkyDay[] {
  assertDate(first, 'first');
  if (!Number.isInteger(count) || count < 1 || count > 366) {
    throw new RangeError(`count must be a whole number from 1 to 366, not ${count}`);
  }
  if (addDays(first, count - 1) > LAST_DATE) {
    throw new RangeError(`count of ${count} from ${first} runs past ${LAST_DATE}`);
  }
  return Array.from({ length: count }, (_, i) => skyDay(place, addDays(first, i)));
}

export function skyNow(place: Place, at: Date): SkyNow {
  assertPlace(place);
  const ms = at.getTime();
  // The outer bounds keep an absurd instant away from the calendar arithmetic.
  if (!(ms >= Date.UTC(1950, 11, 31) && ms < Date.UTC(2100, 0, 2))) {
    throw new RangeError(`at must be a valid instant from 1951 to 2099, not ${String(at)}`);
  }
  const date = civilDate(place.timeZone, ms);
  assertDate(date, 'at');
  const observer = observerAt(place);
  const events = sunEvents(at, new Date(ms + 48 * HOUR), observer);
  const levels = Object.fromEntries(SUN_LEVELS.map(({ level, degrees, rise, set }) => [level, upOrDown(at, events, rise, set, () =>
    degrees === null ? sunIsUp(at, observer) : sunAltitude(at, observer) > degrees)])) as Record<Level, UpOrDown>;
  return {
    date,
    sun: levels.horizon,
    levels,
    moon: upOrDown(at, moonEvents(at, new Date(ms + 48 * HOUR), observer), 'rise', 'set', () => moonIsUp(at, observer)),
    night: currentNight(place, date, ms),
  };
}

/** The night whose window holds the instant, or the next one once its sunrise has happened. */
function currentNight(place: Place, today: CivilDate, at: number): Night {
  let date = today;
  let { start, end } = nightBounds(place, date);
  if (at < start.getTime() || at >= end.getTime()) {
    date = addDays(date, at < start.getTime() ? -1 : 1);
  }
  assertDate(date, 'at');
  const night = nightOf(place, date);
  const { horizon } = night.sun;
  if (horizon.state !== 'crosses' || !horizon.rises.some((rise) => rise.getTime() <= at)) return night;
  const next = addDays(date, 1);
  assertDate(next, 'at');
  return nightOf(place, next);
}

function upOrDown<Kind extends SunEventKind | MoonEventKind>(
  at: Date,
  events: { time: Date; kind: Kind }[],
  rise: Kind,
  set: Kind,
  isUpNow: () => boolean,
): UpOrDown {
  const crossed = events.filter((e) => e.kind === rise || e.kind === set);
  const next = crossed.find((e) => e.time > at);
  if (next) return { isUp: next.kind === set, until: next.time };
  // A crossing at `at` itself decides: on that instant the altitude test can go either way.
  return { isUp: crossed[0] ? crossed[0].kind === rise : isUpNow(), until: null };
}

/** From the date's solar noon to the next: the sun is lowest once in between. */
function nightBounds(place: Place, date: CivilDate): { start: Date; end: Date } {
  const from = startOfDay(place.timeZone, date);
  const [start, end] = sunTransits(new Date(from), new Date(from + 50 * HOUR), observerAt(place))
    .filter((t) => t.kind === 'upper');
  return { start: start!.time, end: end!.time }; // 50 hours always hold two solar noons
}

/** The solar midnights either side of a solar noon: the sun is highest once in between. */
function daytimeBounds(place: Place, noon: Date): { start: Date; end: Date } {
  const from = noon.getTime();
  const [start, end] = sunTransits(new Date(from - 14 * HOUR), new Date(from + 14 * HOUR), observerAt(place))
    .filter((t) => t.kind === 'lower');
  return { start: start!.time, end: end!.time }; // each is within minutes of 12 hours from noon
}

function nightOf(place: Place, date: CivilDate): Night {
  const { start, end } = nightBounds(place, date);
  const window = skyWindow(place, date, start.getTime(), end.getTime());
  const dark = gaps(above(window.sun.civil, window), window);
  const moonlit = overlap(dark, above(window.moon, window));
  return {
    ...window,
    dark,
    moonlit,
    moonArc: moonlit.map((stretch) => toMoonset(place, window.moon, stretch, dark[0]!.start)),
    phase: moonPhase(window),
  };
}

/**
 * The stretch run on to the moon's next set, which may lie past the night's window. It stops a day after
 * `dusk`, where on a 24-hour dial it would start to cover this night again.
 */
function toMoonset(place: Place, moon: Crossings, { start, end }: Interval, dusk: Date): Interval {
  if (moon.state === 'crosses' && moon.sets.some((set) => set.getTime() === end.getTime())) return { start, end };
  const dayOn = new Date(dusk.getTime() + 24 * HOUR);
  const set = moonEvents(end, dayOn, observerAt(place)).find((event) => event.kind === 'set');
  return { start, end: set?.time ?? dayOn };
}

/** Every crossing within [start, end), for the day and the night alike. */
function skyWindow(place: Place, date: CivilDate, startMs: number, endMs: number): SkyWindow {
  const observer = observerAt(place);
  const start = new Date(startMs);
  const end = new Date(endMs);
  // With no crossing the body is on one side throughout, so any instant tells which.
  const middle = new Date((startMs + endMs) / 2);
  const events = sunEvents(start, end, observer);
  const [horizon, civil, nautical, astronomical] = SUN_LEVELS.map(({ degrees, rise, set }) =>
    crossings(events, rise, set, () =>
      degrees === null ? sunIsUp(middle, observer) : sunAltitude(middle, observer) > degrees),
  ) as [Crossings, Crossings, Crossings, Crossings];
  return {
    date, start, end,
    sun: { horizon, civil, nautical, astronomical },
    moon: crossings(moonEvents(start, end, observer), 'rise', 'set', () => moonIsUp(middle, observer)),
  };
}

function crossings<Kind extends string>(
  events: { time: Date; kind: Kind }[],
  rise: Kind,
  set: Kind,
  isAbove: () => boolean,
): Crossings {
  const times = (kind: Kind) => events.filter((e) => e.kind === kind).map((e) => e.time);
  const rises = times(rise);
  const sets = times(set);
  if (rises.length > 0 || sets.length > 0) return { state: 'crosses', rises, sets };
  return { state: isAbove() ? 'staysAbove' : 'staysBelow' };
}

function observerAt({ latitude, longitude }: Place): Observer {
  return { latitudeDeg: latitude, longitudeDeg: longitude };
}

/** Altitude of a position seen from the Earth's center, in degrees, without refraction. */
function altitude(at: Date, observer: Observer, body: { raDeg: number; decDeg: number }): number {
  const latitude = observer.latitudeDeg * DEG;
  const declination = body.decDeg * DEG;
  const hourAngle = (greenwichSiderealTime(at) + observer.longitudeDeg - body.raDeg) * DEG;
  return Math.asin(
    Math.sin(latitude) * Math.sin(declination)
    + Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle),
  ) / DEG;
}

// Twilight levels are geometric altitudes; almanac's sunAltAz is refracted, so it can't be used.
function sunAltitude(at: Date, observer: Observer): number {
  return altitude(at, observer, sunPosition(at));
}

/** Up if it sets next; a month always holds a crossing, even near the poles. */
function moonIsUp(at: Date, observer: Observer): boolean {
  const month = new Date(at.getTime() + 30 * 24 * HOUR);
  return moonEvents(new Date(at.getTime() + 1), month, observer)[0]?.kind === 'set';
}

/** The parts of a window with the body above the level. */
export function above(crossed: Crossings, { start, end }: Interval): Interval[] {
  if (crossed.state === 'staysBelow') return [];
  if (crossed.state === 'staysAbove') return [{ start, end }];
  const events = [
    ...crossed.rises.map((time) => ({ time, up: true })),
    ...crossed.sets.map((time) => ({ time, up: false })),
  ].sort((a, b) => a.time.getTime() - b.time.getTime());
  const intervals: Interval[] = [];
  let since = events[0]?.up ? null : start;
  for (const { time, up } of events) {
    if (up) since ??= time;
    else if (since) {
      intervals.push({ start: since, end: time });
      since = null;
    }
  }
  if (since) intervals.push({ start: since, end });
  return intervals.filter((i) => i.start < i.end);
}

/** The parts of a window outside the intervals, which are in order and within it. */
function gaps(intervals: Interval[], { start, end }: Interval): Interval[] {
  return [start, ...intervals.flatMap((i) => [i.start, i.end]), end]
    .flatMap((from, i, edges) => (i % 2 === 0 ? [{ start: from, end: edges[i + 1]! }] : []))
    .filter((i) => i.start < i.end);
}

function overlap(a: Interval[], b: Interval[]): Interval[] {
  return a.flatMap((x) => b.flatMap((y) => {
    const start = x.start > y.start ? x.start : y.start;
    const end = x.end < y.end ? x.end : y.end;
    return start < end ? [{ start, end }] : [];
  }));
}

function moonPhase({ start, end }: Interval): Night['phase'] {
  const { fraction, phase } = moonIllumination(new Date((start.getTime() + end.getTime()) / 2));
  const principal = searchMoonPhases(start, end)[0];
  const between = (['waxingCrescent', 'waxingGibbous', 'waningGibbous', 'waningCrescent'] as const);
  // `phase` is 0 at new and 0.5 at full, so each quarter of it is one of the shapes in between.
  return { name: principal?.phase ?? between[Math.floor(phase * 4)]!, illuminated: fraction };
}
