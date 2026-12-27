// What the sun and moon do at a place: by civil day, by night (solar noon to solar noon) and right
// now. Pure functions of their arguments: no clock, no network, no device zone. Times are for a flat
// sea-level horizon; terrain and cloud are not considered.

import {
  greenwichSiderealTime, moonEvents, moonIllumination, moonPosition, searchMoonPhases, sunEvents,
  sunIsUp, sunPosition, sunTransits, type MoonEventKind, type Observer, type SunEventKind,
} from '@openwaters/almanac';
import { addDays, assertDate, assertPlace, civilDate, startOfDay } from './civilTime';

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
export interface SkyDay extends SkyWindow { daylight: Interval[]; night: Night }
export interface Night extends SkyWindow {
  dark: Interval[]; moonlit: Interval[];
  phase: { name: PhaseName; illuminated: number }; // 0 to 1
}
export type PhaseName =
  | 'new' | 'waxingCrescent' | 'firstQuarter' | 'waxingGibbous'
  | 'full' | 'waningGibbous' | 'lastQuarter' | 'waningCrescent';
export interface UpOrDown { isUp: boolean; until: Date | null } // null: no change within 48 hours
export interface SkyNow { date: CivilDate; sun: UpOrDown; moon: UpOrDown; night: Night }

const HOUR = 3_600_000;
const EARTH_RADIUS_KM = 6378.14;
const MOON_RADIUS_KM = 1737.4;
const REFRACTION_DEG = 34 / 60;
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
  return { ...window, daylight: above(window.sun.horizon, window), night: nightOf(place, date) };
}

export function skyDays(place: Place, first: CivilDate, count: number): SkyDay[] {
  assertDate(first, 'first');
  if (!Number.isInteger(count) || count < 1 || count > 366) {
    throw new RangeError(`count must be a whole number from 1 to 366, not ${count}`);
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
  return {
    date,
    sun: upOrDown(at, sunEvents(at, new Date(ms + 48 * HOUR), observer), () => sunIsUp(at, observer)),
    moon: upOrDown(at, moonEvents(at, new Date(ms + 48 * HOUR), observer), () => moonIsUp(at, observer)),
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

function upOrDown(
  at: Date,
  events: { time: Date; kind: SunEventKind | MoonEventKind }[],
  isUpNow: () => boolean,
): UpOrDown {
  // A second search can put the same crossing a few milliseconds away, so one within a second of
  // `at` has happened.
  const next = events.find(
    (e) => (e.kind === 'rise' || e.kind === 'set') && e.time.getTime() > at.getTime() + 1000,
  );
  return next ? { isUp: next.kind === 'set', until: next.time } : { isUp: isUpNow(), until: null };
}

/** From the date's solar noon to the next: the sun is lowest once in between. */
function nightBounds(place: Place, date: CivilDate): { start: Date; end: Date } {
  const from = startOfDay(place.timeZone, date);
  const [start, end] = sunTransits(new Date(from), new Date(from + 50 * HOUR), observerAt(place))
    .filter((t) => t.kind === 'upper');
  return { start: start!.time, end: end!.time }; // 50 hours always hold two solar noons
}

function nightOf(place: Place, date: CivilDate): Night {
  const { start, end } = nightBounds(place, date);
  const window = skyWindow(place, date, start.getTime(), end.getTime());
  const dark = gaps(above(window.sun.civil, window), window);
  return {
    ...window,
    dark,
    moonlit: overlap(dark, above(window.moon, window)),
    phase: moonPhase(window),
  };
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

/** Almanac's moonrise rule, upper limb on a refracted horizon, which it offers no function for. */
function moonIsUp(at: Date, observer: Observer): boolean {
  const moon = moonPosition(at);
  const geocentric = altitude(at, observer, moon);
  // The Moon is near enough that standing on the surface lowers it by up to a degree.
  const parallax = Math.asin(EARTH_RADIUS_KM / moon.distanceKm) / DEG * Math.cos(geocentric * DEG);
  const semidiameter = Math.asin(MOON_RADIUS_KM / moon.distanceKm) / DEG;
  return geocentric - parallax > -REFRACTION_DEG - semidiameter;
}

/** The parts of a window with the body above the level. */
function above(crossed: Crossings, { start, end }: Interval): Interval[] {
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
