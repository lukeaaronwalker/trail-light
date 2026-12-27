// Expected times are the US Naval Observatory's, from story 001. Run under several TZ values: no
// answer may depend on the machine's zone.

import { describe, expect, it } from 'vitest';
import { addDays, startOfDay } from '../../src/civilTime';
import { skyDay, skyDays, skyNow, type Crossings, type Interval, type Place } from '../../src/sky';

const at = (latitude: number, longitude: number, timeZone: string): Place =>
  ({ latitude, longitude, timeZone });
const grandCanyon = at(36.1, -112.1, 'America/Phoenix');
const yosemite = at(37.75, -119.6, 'America/Los_Angeles');
const fairbanks = at(64.8, -147.7, 'America/Anchorage');
const nenana = at(64.8, -148.1, 'America/Anchorage');
const kotzebue = at(66.9, -162.6, 'America/Nome');
const utqiagvik = at(71.3, -156.8, 'America/Anchorage');

function near(actual: Date | null | undefined, expected: string): void {
  expect(Math.abs(actual!.getTime() - Date.parse(expected)), `${actual?.toISOString()} ${expected}`)
    .toBeLessThanOrEqual(60_000);
}

function crossing(c: Crossings, rises: string[], sets: string[]): void {
  if (c.state !== 'crosses') throw new Error(`expected crossings, got ${c.state}`);
  expect([c.rises.length, c.sets.length]).toEqual([rises.length, sets.length]);
  rises.forEach((t, i) => near(c.rises[i], t));
  sets.forEach((t, i) => near(c.sets[i], t));
}

function intervals(actual: Interval[], expected: [string, string][]): void {
  expect(actual).toHaveLength(expected.length);
  expected.forEach(([start, end], i) => {
    near(actual[i]!.start, start);
    near(actual[i]!.end, end);
  });
}

describe('civil days', () => {
  it.each([
    ['America/Los_Angeles', '2026-03-08', '2026-03-08T08:00Z', 23],
    ['America/Los_Angeles', '2026-11-01', '2026-11-01T07:00Z', 25],
    ['America/Santiago', '2026-09-06', '2026-09-06T04:00Z', 23], // 00:00 does not exist
    ['America/Havana', '2025-11-02', '2025-11-02T04:00Z', 25], // 00:00 happens twice
    ['Pacific/Auckland', '2026-12-27', '2026-12-26T11:00Z', 24],
    ['Pacific/Kiritimati', '2026-06-01', '2026-05-31T10:00Z', 24],
  ])('%s %s starts at its first instant and lasts %s', (zone, date, start, hours) => {
    const from = startOfDay(zone, date);
    expect(new Date(from)).toEqual(new Date(start));
    expect((startOfDay(zone, addDays(date, 1)) - from) / 3_600_000).toBe(hours);
  });
});

describe('a day and its night', () => {
  const day = skyDay(grandCanyon, '2026-10-20');

  it('holds the civil day’s events', () => {
    crossing(day.sun.horizon, ['2026-10-20T06:40-07:00'], ['2026-10-20T17:46-07:00']);
    crossing(day.sun.astronomical, ['2026-10-20T05:14-07:00'], ['2026-10-20T19:11-07:00']);
    crossing(day.moon, ['2026-10-20T14:55-07:00'], ['2026-10-20T00:52-07:00']);
  });

  it('pairs the evening with the next morning', () => {
    const { night } = day;
    crossing(night.sun.civil, ['2026-10-21T06:15-07:00'], ['2026-10-20T18:12-07:00']);
    intervals(night.dark, [['2026-10-20T18:12-07:00', '2026-10-21T06:15-07:00']]);
    intervals(night.moonlit, [['2026-10-20T18:12-07:00', '2026-10-21T01:53-07:00']]);
    expect(night.phase.name).toBe('waxingGibbous');
    expect(night.phase.illuminated).toBeCloseTo(0.74, 1);
  });

  it('keeps the sunset after midnight with the evening before', () => {
    const { night } = skyDay(fairbanks, '2026-06-20');
    crossing(night.sun.horizon, ['2026-06-21T02:59-08:00'], ['2026-06-21T00:46-08:00']);
    expect(night.sun.civil.state).toBe('staysAbove');
    expect([night.dark, night.moonlit]).toEqual([[], []]);
  });

  it('gives the date its own morning and evening, even when the sun sets after midnight', () => {
    crossing(day.daytime.sun.astronomical, ['2026-10-20T05:14-07:00'], ['2026-10-20T19:11-07:00']);
    const { daytime } = skyDay(fairbanks, '2026-06-20');
    crossing(daytime.sun.horizon, ['2026-06-20T02:58-08:00'], ['2026-06-21T00:46-08:00']);
    expect(daytime.sun.civil.state).toBe('staysAbove');
  });

  it('spans a clock change with a late moonrise', () => {
    const { night } = skyDay(yosemite, '2026-10-31');
    intervals(night.moonlit, [['2026-11-01T06:20Z', '2026-11-01T13:57Z']]);
  });

  it('splits moonlight around a set and a rise', () => {
    intervals(skyDay(kotzebue, '2026-03-21').night.moonlit, [
      ['2026-03-21T22:05-08:00', '2026-03-22T04:23-08:00'],
      ['2026-03-22T07:00-08:00', '2026-03-22T07:48-08:00'],
    ]);
  });

  it('keeps a moon that never sets up through the dark', () => {
    const { night } = skyDay(kotzebue, '2026-12-21');
    expect(night.moon.state).toBe('staysAbove');
    expect(night.moonlit).toEqual(night.dark);
  });

  it('reports both sunsets of a civil day that has two', () => {
    const july = skyDay(nenana, '2026-07-15');
    crossing(july.sun.horizon, ['2026-07-15T03:55-08:00'],
      ['2026-07-15T00:02-08:00', '2026-07-15T23:59-08:00']);
    intervals(july.daylight, [
      ['2026-07-15T00:00-08:00', '2026-07-15T00:02-08:00'],
      ['2026-07-15T03:55-08:00', '2026-07-15T23:59-08:00'],
    ]);
    expect(july.daylight[0]!.start).toEqual(july.start);
  });
});

describe('polar day and night', () => {
  it.each([
    ['2026-06-21', 'staysAbove', 'staysAbove', 'staysAbove'],
    ['2026-12-21', 'staysBelow', 'crosses', 'crosses'],
  ])('Utqiagvik %s', (date, horizon, civil, nautical) => {
    const { sun } = skyDay(utqiagvik, date).night;
    expect([sun.horizon.state, sun.civil.state, sun.nautical.state]).toEqual([horizon, civil, nautical]);
  });

  it('counts a whole day of sun or none as daylight', () => {
    const summer = skyDay(utqiagvik, '2026-06-21');
    expect(summer.daylight).toEqual([{ start: summer.start, end: summer.end }]);
    expect(skyDay(utqiagvik, '2026-12-21').daylight).toEqual([]);
  });

  it('is dark for the whole window when the sun never reaches civil dawn', () => {
    const { night } = skyDay(at(78.2, 15.6, 'Arctic/Longyearbyen'), '2026-12-21');
    expect(night.sun.civil.state).toBe('staysBelow');
    expect(night.sun.nautical.state).toBe('crosses');
    expect(night.dark).toEqual([{ start: night.start, end: night.end }]);
  });

  it('says a moon with no rise or set is where its neighbors leave it', () => {
    let checked = 0;
    for (let date = '2026-01-01'; date < '2027-01-01'; date = addDays(date, 1)) {
      const { night } = skyDay(utqiagvik, date);
      if (night.moon.state === 'crosses') continue;
      const next = skyNow(utqiagvik, night.end).moon;
      // Straight after a window without a crossing, the moon is still on the same side.
      expect(next.isUp, date).toBe(night.moon.state === 'staysAbove');
      checked += 1;
    }
    expect(checked).toBeGreaterThan(50);
  }, 30_000);
});

describe('now', () => {
  it.each([
    [grandCanyon, '2026-10-20T17:00-07:00', '2026-10-20', '2026-10-20'],
    [grandCanyon, '2026-10-21T02:30-07:00', '2026-10-21', '2026-10-20'],
    [grandCanyon, '2026-10-21T08:00-07:00', '2026-10-21', '2026-10-21'],
    [fairbanks, '2026-06-21T00:20-08:00', '2026-06-21', '2026-06-20'],
    [kotzebue, '2026-12-21T12:30-09:00', '2026-12-21', '2026-12-20'],
    [kotzebue, '2026-12-21T13:15-09:00', '2026-12-21', '2026-12-21'],
    [utqiagvik, '2026-06-21T12:00-08:00', '2026-06-21', '2026-06-20'],
    [utqiagvik, '2026-12-21T12:00-09:00', '2026-12-21', '2026-12-20'],
  ])('%# picks the night', (place, instant, date, night) => {
    const now = skyNow(place, new Date(instant));
    expect([now.date, now.night.date]).toEqual([date, night]);
    expect(now.night).toEqual(skyDay(place, night).night);
  });

  it('counts an event as happened at its own instant', () => {
    let instant = new Date('2026-10-20T17:00-07:00');
    for (let i = 0; i < 6; i += 1) {
      const before = skyNow(grandCanyon, instant).sun;
      expect(skyNow(grandCanyon, before.until!).sun.isUp).toBe(!before.isUp);
      instant = before.until!;
    }
  });
});

describe('a rise with no set for days', () => {
  it.each([
    ['moon', fairbanks, '2026-01-27T08:56-09:00'],
    ['sun', utqiagvik, '2026-05-10T02:56-08:00'],
  ] as const)('leaves the %s up at its own instant', (body, place, usno) => {
    const before = skyNow(place, new Date(Date.parse(usno) - 3_600_000))[body];
    expect(before.isUp).toBe(false);
    near(before.until, usno);
    expect(skyNow(place, before.until!)[body]).toEqual({ isUp: true, until: null });
  });
});

describe('bad input', () => {
  it('names count when a range runs past the last date', () => {
    expect(() => skyDays(grandCanyon, '2099-12-30', 5)).toThrow(/^count /);
    expect(skyDays(grandCanyon, '2099-12-30', 2)).toHaveLength(2);
  });

  it.each(['latitude', 'longitude'] as const)('names %s', (name) => {
    expect(() => skyDay({ ...grandCanyon, [name]: Number.NaN }, '2026-10-20')).toThrow(RangeError);
    expect(() => skyDay({ ...grandCanyon, [name]: 181 }, '2026-10-20')).toThrow(name);
  });

  it('does not fall back to the machine’s zone', () => {
    const noZone = { latitude: 1, longitude: 2 } as Place;
    expect(() => skyDay(noZone, '2026-10-20')).toThrow(/timeZone/);
  });

  it('accepts both ends of the range in zones far from UTC', () => {
    for (const zone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
      const place = at(0, zone === 'Pacific/Kiritimati' ? -157 : -170, zone);
      expect(skyDay(place, '1951-01-01').date).toBe('1951-01-01');
      expect(skyDay(place, '2099-12-31').date).toBe('2099-12-31');
    }
  });

  it('refuses an instant whose night falls before the range', () => {
    const early = new Date(startOfDay(grandCanyon.timeZone, '1951-01-01') + 3_600_000);
    expect(() => skyNow(grandCanyon, early)).toThrow(/^at /);
  });
});
