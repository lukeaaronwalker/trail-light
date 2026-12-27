// Acceptance tests for docs/stories/001-sky-engine, the sky functions (AC-1 to AC-14).
import { afterEach, describe, expect, test, vi } from 'vitest';
import { skyDay, skyDays, skyNow } from '../../src/sky';
import type { Night, Place, SkyDay } from '../../src/sky';
import {
  crosses, fairbanks, fiordland, grandCanyon, illuminated, intervals, kotzebue, longyearbyen, near,
  nenana, santiago, utqiagvik, yosemite,
} from './expect';

/** A full local timestamp: day is 'YYYY-MM-DD', time 'HH:MM', offset like '-07:00'. */
const at = (offset: string) => (day: string, time: string) => `${day}T${time}:00${offset}`;

// AC-1
function checkGrandCanyonDay(day: SkyDay): void {
  const t = (time: string) => at('-07:00')('2026-10-20', time);
  expect(day.date).toBe('2026-10-20');
  expect(day.start).toEqual(new Date('2026-10-20T07:00:00Z'));
  expect(day.end).toEqual(new Date('2026-10-21T07:00:00Z'));
  crosses(day.sun.horizon, { rises: [t('06:40')], sets: [t('17:46')] }, 'day horizon');
  crosses(day.sun.civil, { rises: [t('06:14')], sets: [t('18:12')] }, 'day civil');
  crosses(day.sun.nautical, { rises: [t('05:44')], sets: [t('18:42')] }, 'day nautical');
  crosses(day.sun.astronomical, { rises: [t('05:14')], sets: [t('19:11')] }, 'day astronomical');
  crosses(day.moon, { rises: [t('14:55')], sets: [t('00:52')] }, 'day moon');
  intervals(day.daylight, [[t('06:40'), t('17:46')]], 'daylight');
}

// AC-2
function checkGrandCanyonNight(night: Night): void {
  const eve = (time: string) => at('-07:00')('2026-10-20', time);
  const morn = (time: string) => at('-07:00')('2026-10-21', time);
  expect(night.date).toBe('2026-10-20');
  crosses(night.sun.horizon, { sets: [eve('17:46')], rises: [morn('06:41')] }, 'night horizon');
  crosses(night.sun.civil, { sets: [eve('18:12')], rises: [morn('06:15')] }, 'night civil');
  crosses(night.sun.nautical, { sets: [eve('18:42')], rises: [morn('05:45')] }, 'night nautical');
  crosses(night.sun.astronomical, { sets: [eve('19:11')], rises: [morn('05:15')] }, 'night astronomical');
  crosses(night.moon, { rises: [eve('14:55')], sets: [morn('01:53')] }, 'night moon');
  intervals(night.dark, [[eve('18:12'), morn('06:15')]], 'dark');
  intervals(night.moonlit, [[eve('18:12'), morn('01:53')]], 'moonlit');
  expect(night.phase.name).toBe('waxingGibbous');
  illuminated(night.phase.illuminated, 0.74);
}

// AC-3
function checkFiordland(day: SkyDay): void {
  const d27 = (time: string) => at('+13:00')('2026-12-27', time);
  const d28 = (time: string) => at('+13:00')('2026-12-28', time);
  crosses(day.sun.horizon, { rises: [d27('06:02')], sets: [d27('21:36')] }, 'day horizon');
  crosses(day.moon, { rises: [], sets: [d27('09:23')] }, 'day moon');
  const { night } = day;
  crosses(night.sun.horizon, { sets: [d27('21:36')], rises: [d28('06:03')] }, 'night horizon');
  crosses(night.sun.civil, { sets: [d27('22:13')], rises: [d28('05:26')] }, 'night civil');
  crosses(night.sun.nautical, { sets: [d27('23:02')], rises: [d28('04:37')] }, 'night nautical');
  crosses(night.sun.astronomical, { sets: [d28('00:06')], rises: [d28('03:33')] }, 'night astronomical');
  intervals(night.moonlit, [[d28('00:03'), d28('05:26')]], 'moonlit');
  expect(night.phase.name).toBe('waningGibbous');
  illuminated(night.phase.illuminated, 0.83);
}

describe('a day and its night', () => {
  test('AC-1: a day holds every rise and set in local civil time', () => { // AC-1
    checkGrandCanyonDay(skyDay(grandCanyon, '2026-10-20'));
  });

  test('AC-2: the night pairs this evening with tomorrow morning', () => { // AC-2
    checkGrandCanyonNight(skyDay(grandCanyon, '2026-10-20').night);
  });

  test("AC-3: a place 13 hours ahead of UTC is reported in its own zone", () => { // AC-3
    checkFiordland(skyDay(fiordland, '2026-12-27'));
  });
});

describe("AC-3: the phone's zone and clock do not change the answers", () => { // AC-3
  const machineZone = process.env.TZ;
  afterEach(() => {
    vi.useRealTimers();
    if (machineZone === undefined) delete process.env.TZ;
    else process.env.TZ = machineZone;
    vi.resetModules();
  });

  for (const [zone, januaryOffset] of [['UTC', 0], ['Asia/Kolkata', -330], ['Pacific/Auckland', -780]] as const) {
    test(`AC-1 to AC-3 hold with TZ=${zone} and the clock in 1999`, async () => {
      process.env.TZ = zone;
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('1999-01-01T00:00:00Z'));
      expect(new Date(2026, 0, 1).getTimezoneOffset(), 'the TZ switch took effect').toBe(januaryOffset);
      vi.resetModules(); // nothing read at import time or cached survives from another zone
      const sky = await import('../../src/sky');

      const canyon = sky.skyDay(grandCanyon, '2026-10-20');
      checkGrandCanyonDay(canyon);
      checkGrandCanyonNight(canyon.night);
      checkFiordland(sky.skyDay(fiordland, '2026-12-27'));
    });
  }

  test('the whole result is identical across zones', async () => {
    const results: unknown[] = [];
    for (const zone of ['UTC', 'Asia/Kolkata', 'Pacific/Auckland']) {
      process.env.TZ = zone;
      vi.resetModules();
      const sky = await import('../../src/sky');
      results.push([sky.skyDay(grandCanyon, '2026-10-20'), sky.skyDay(fiordland, '2026-12-27')]);
    }
    expect(results[1]).toStrictEqual(results[0]);
    expect(results[2]).toStrictEqual(results[0]);
  });
});

describe('AC-4: civil days of 23 and 25 hours', () => { // AC-4
  test.each([
    ['spring forward', yosemite, '2026-03-08', '2026-03-08T08:00:00Z', '2026-03-09T07:00:00Z', 23],
    ['fall back', yosemite, '2026-11-01', '2026-11-01T07:00:00Z', '2026-11-02T08:00:00Z', 25],
    ['a date with no midnight', santiago, '2026-09-06', '2026-09-06T04:00:00Z', '2026-09-07T03:00:00Z', 23],
  ])('%s', (_name, place, date, start, end, hours) => {
    const day = skyDay(place, date);
    expect(day.start).toEqual(new Date(start));
    expect(day.end).toEqual(new Date(end));
    expect((day.end.getTime() - day.start.getTime()) / 3_600_000).toBe(hours);
  });
});

test('AC-5: a night through a clock change, with a late moonrise', () => { // AC-5
  const pdt = (time: string) => at('-07:00')('2026-10-31', time);
  const pst = (time: string) => at('-08:00')('2026-11-01', time);
  const { night } = skyDay(yosemite, '2026-10-31');
  const { horizon, civil } = night.sun;
  crosses(horizon, { sets: [pdt('18:01')], rises: [pst('06:24')] }, 'horizon');
  crosses(civil, { sets: [pdt('18:28')], rises: [pst('05:57')] }, 'civil');
  expect(night.moon.state).toBe('crosses');
  if (night.moon.state === 'crosses') {
    expect(night.moon.rises).toHaveLength(1);
    near(night.moon.rises[0], pdt('23:20'), 'moonrise');
  }
  intervals(night.moonlit, [['2026-11-01T06:20:00Z', '2026-11-01T13:57:00Z']], 'moonlit');
});

test('AC-6: a sunset after midnight belongs to the evening before', () => { // AC-6
  const t = (time: string) => at('-08:00')('2026-06-21', time);
  const { night } = skyDay(fairbanks, '2026-06-20');
  crosses(night.sun.horizon, { sets: [t('00:46')], rises: [t('02:59')] }, 'horizon');
  expect(night.sun.civil).toEqual({ state: 'staysAbove' });
  expect(night.sun.nautical).toEqual({ state: 'staysAbove' });
  expect(night.sun.astronomical).toEqual({ state: 'staysAbove' });
  expect(night.dark).toEqual([]);
  expect(night.moonlit).toEqual([]);
});

describe('AC-7: an event twice, or never, in a civil day', () => { // AC-7
  const akdt = at('-08:00');

  test('two sunsets in one day split the daylight', () => {
    const day = skyDay(nenana, '2026-07-15');
    const first = akdt('2026-07-15', '00:02');
    const rise = akdt('2026-07-15', '03:55');
    const second = akdt('2026-07-15', '23:59');
    crosses(day.sun.horizon, { rises: [rise], sets: [first, second] }, 'horizon');
    intervals(day.daylight, [[day.start, first], [rise, second]], 'daylight');
  });

  test.each([
    ['2026-07-14', '00:02'],
    ['2026-07-15', '23:59'],
  ])('the night of %s has the %s sunset', (date, time) => {
    const { horizon } = skyDay(nenana, date).night.sun;
    expect(horizon.state).toBe('crosses');
    if (horizon.state !== 'crosses') return;
    expect(horizon.sets).toHaveLength(1);
    near(horizon.sets[0], akdt('2026-07-15', time), 'sunset');
  });

  test('a day with a sunrise and no sunset is light to its end', () => {
    const day = skyDay(fairbanks, '2026-05-30');
    const rise = akdt('2026-05-30', '03:38');
    crosses(day.sun.horizon, { rises: [rise], sets: [] }, 'horizon');
    intervals(day.daylight, [[rise, day.end]], 'daylight');
  });

  test('a day with a moonset and no moonrise', () => {
    const day = skyDay(grandCanyon, '2026-11-01');
    crosses(day.moon, { rises: [], sets: [at('-07:00')('2026-11-01', '13:32')] }, 'moon');
  });
});

test('AC-8: a sunrise after clock noon, and a moon up all night', () => { // AC-8
  const eve = (time: string) => at('-09:00')('2026-12-21', time);
  const morn = (time: string) => at('-09:00')('2026-12-22', time);
  const { night } = skyDay(kotzebue, '2026-12-21');
  crosses(night.sun.horizon, { sets: [eve('14:39')], rises: [morn('12:59')] }, 'horizon');
  intervals(night.dark, [[eve('16:43'), morn('10:55')]], 'dark');
  expect(night.moon).toEqual({ state: 'staysAbove' });
  expect(night.moonlit).toEqual(night.dark);
  illuminated(night.phase.illuminated, 0.96);
});

describe('AC-9: polar day and night, at each level', () => { // AC-9
  const summer = at('-08:00');
  const winter = at('-09:00');

  test.each(['2026-06-21'])('midnight sun on %s: never dark', (date) => {
    const { night } = skyDay(utqiagvik, date);
    expect(night.sun.horizon).toEqual({ state: 'staysAbove' });
    expect(night.sun.civil).toEqual({ state: 'staysAbove' });
    expect(night.sun.nautical).toEqual({ state: 'staysAbove' });
    expect(night.dark).toEqual([]);
  });

  test('the first sunset of summer', () => {
    const { night } = skyDay(utqiagvik, '2026-08-01');
    crosses(night.sun.horizon, {
      sets: [summer('2026-08-02', '02:01')], rises: [summer('2026-08-02', '03:07')],
    }, 'horizon');
    expect(night.sun.civil).toEqual({ state: 'staysAbove' });
    expect(night.sun.nautical).toEqual({ state: 'staysAbove' });
    expect(night.dark).toEqual([]);
  });

  test('the last sunset of autumn has no sunrise', () => {
    const eve = (time: string) => winter('2026-11-18', time);
    const morn = (time: string) => winter('2026-11-19', time);
    const { night } = skyDay(utqiagvik, '2026-11-18');
    crosses(night.sun.horizon, { sets: [eve('13:41')], rises: [] }, 'horizon');
    crosses(night.sun.civil, { sets: [eve('16:16')], rises: [morn('10:12')] }, 'civil');
    crosses(night.sun.nautical, { sets: [eve('17:49')], rises: [morn('08:38')] }, 'nautical');
    intervals(night.dark, [[eve('16:16'), morn('10:12')]], 'dark');
  });

  test('polar night with civil twilight', () => {
    const eve = (time: string) => winter('2026-12-21', time);
    const morn = (time: string) => winter('2026-12-22', time);
    const { night } = skyDay(utqiagvik, '2026-12-21');
    expect(night.sun.horizon).toEqual({ state: 'staysBelow' });
    crosses(night.sun.civil, { sets: [eve('14:54')], rises: [morn('11:57')] }, 'civil');
    crosses(night.sun.nautical, { sets: [eve('17:05')], rises: [morn('09:46')] }, 'nautical');
    intervals(night.dark, [[eve('14:54'), morn('11:57')]], 'dark');
  });

  test('polar night without civil twilight is dark for the whole window', () => {
    const { night } = skyDay(longyearbyen, '2026-12-21');
    expect(night.sun.horizon).toEqual({ state: 'staysBelow' });
    expect(night.sun.civil).toEqual({ state: 'staysBelow' });
    expect(night.sun.nautical.state).toBe('crosses');
    intervals(night.dark, [[night.start, night.end]], 'dark');
  });

  test('daylight is the whole civil day in summer and empty in winter', () => {
    const june = skyDay(utqiagvik, '2026-06-21');
    intervals(june.daylight, [[june.start, june.end]], 'June daylight');
    expect(skyDay(utqiagvik, '2026-12-21').daylight).toEqual([]);
  });
});

test('AC-10: moonlight in two parts', () => { // AC-10
  const eve = (time: string) => at('-08:00')('2026-03-21', time);
  const morn = (time: string) => at('-08:00')('2026-03-22', time);
  const { night } = skyDay(kotzebue, '2026-03-21');
  crosses(night.sun.civil, { sets: [eve('22:05')], rises: [morn('07:48')] }, 'civil');
  crosses(night.moon, { sets: [morn('04:23')], rises: [morn('07:00')] }, 'moon');
  intervals(night.moonlit, [[eve('22:05'), morn('04:23')], [morn('07:00'), morn('07:48')]], 'moonlit');
  expect(night.phase.name).toBe('waxingCrescent');
  illuminated(night.phase.illuminated, 0.15);
});

describe('AC-11: a principal phase names exactly the night that holds its instant', () => { // AC-11
  const rows: [Place, string, string, number | null][] = [
    [grandCanyon, '2026-10-17', 'firstQuarter', null],
    [grandCanyon, '2026-10-18', 'waxingGibbous', null],
    [grandCanyon, '2026-10-24', 'waxingGibbous', null],
    [grandCanyon, '2026-10-25', 'full', 1],
    [grandCanyon, '2026-10-26', 'waningGibbous', null],
    [yosemite, '2026-10-31', 'waningGibbous', 0.56],
    [yosemite, '2026-11-01', 'lastQuarter', null],
    [yosemite, '2026-11-02', 'waningCrescent', null],
    [grandCanyon, '2026-11-07', 'waningCrescent', null],
    [grandCanyon, '2026-11-08', 'new', 0],
    [grandCanyon, '2026-11-09', 'waxingCrescent', null],
  ];

  test.each(rows)('%o night of %s is %s', (place, date, name, fraction) => {
    const { night } = skyDay(place, date);
    expect(night.phase.name).toBe(name);
    if (fraction !== null) illuminated(night.phase.illuminated, fraction);
  });

  test('a new moon gives no moonlight', () => {
    expect(skyDay(grandCanyon, '2026-11-08').night.moonlit).toEqual([]);
  });
});

describe('AC-12: now', () => { // AC-12
  const mst = at('-07:00');
  const akdt = at('-08:00');
  const akst = at('-09:00');
  // [name, place, instant, date, sun up, sun until, moon up, moon until, night date]
  const rows: [string, Place, string, string, boolean, string | null, boolean, string | null, string][] = [
    ['canyon evening', grandCanyon, mst('2026-10-20', '17:00'), '2026-10-20',
      true, mst('2026-10-20', '17:46'), true, mst('2026-10-21', '01:53'), '2026-10-20'],
    ['canyon small hours', grandCanyon, mst('2026-10-21', '02:30'), '2026-10-21',
      false, mst('2026-10-21', '06:41'), false, mst('2026-10-21', '15:21'), '2026-10-20'],
    ['canyon after sunrise', grandCanyon, mst('2026-10-21', '08:00'), '2026-10-21',
      true, mst('2026-10-21', '17:45'), false, mst('2026-10-21', '15:21'), '2026-10-21'],
    ['Fairbanks sun still up after midnight', fairbanks, akdt('2026-06-21', '00:20'), '2026-06-21',
      true, akdt('2026-06-21', '00:46'), true, akdt('2026-06-21', '01:32'), '2026-06-20'],
    ['Kotzebue before a noon sunrise', kotzebue, akst('2026-12-21', '12:30'), '2026-12-21',
      false, akst('2026-12-21', '12:58'), true, null, '2026-12-20'],
    ['Kotzebue after a noon sunrise', kotzebue, akst('2026-12-21', '13:15'), '2026-12-21',
      true, akst('2026-12-21', '14:39'), true, null, '2026-12-21'],
    ['midnight sun', utqiagvik, akdt('2026-06-21', '12:00'), '2026-06-21',
      true, null, false, akdt('2026-06-21', '15:01'), '2026-06-20'],
    ['polar night', utqiagvik, akst('2026-12-21', '12:00'), '2026-12-21',
      false, null, true, null, '2026-12-20'],
  ];

  describe.each(rows)('%s', (_name, place, instant, date, sunUp, sunUntil, moonUp, moonUntil, nightDate) => {
    test('date, sun, moon and night', () => {
      const now = skyNow(place, new Date(instant));
      expect(now.date).toBe(date);
      for (const [body, isUp, until] of [['sun', sunUp, sunUntil], ['moon', moonUp, moonUntil]] as const) {
        expect(now[body].isUp, `${body} isUp`).toBe(isUp);
        if (until === null) expect(now[body].until, `${body} until`).toBeNull();
        else near(now[body].until, until, `${body} until`);
      }
      expect(now.night.date).toBe(nightDate);
      expect(now.night).toStrictEqual(skyDay(place, nightDate).night);
    });

    if (sunUntil !== null || moonUntil !== null) {
      test('asked again at `until`, that body has flipped', () => {
        const now = skyNow(place, new Date(instant));
        for (const body of ['sun', 'moon'] as const) {
          const { until, isUp } = now[body];
          if (until === null) continue;
          expect(skyNow(place, until)[body].isUp, `${body} at ${until.toISOString()}`).toBe(!isUp);
        }
      });
    }
  });
});

test('AC-13: a range of dates matches each date on its own', () => { // AC-13
  const dates = ['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02'];
  const days = skyDays(yosemite, '2026-10-30', 4);
  expect(days.map((d) => d.date)).toEqual(dates);
  days.forEach((day, i) => expect(day).toStrictEqual(skyDay(yosemite, dates[i]!)));
});

describe('AC-14: bad input is refused with a RangeError that names it', () => { // AC-14
  const noon = new Date('2026-10-20T19:00:00Z');

  function refused(call: () => unknown, names: RegExp): void {
    let thrown: unknown;
    try {
      call();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(RangeError);
    expect((thrown as RangeError).message).toMatch(names);
  }

  describe.each([
    ['latitude 91', { latitude: 91 }, /latitude/i],
    ['latitude NaN', { latitude: Number.NaN }, /latitude/i],
    ['longitude -181', { longitude: -181 }, /longitude/i],
    ['zone Mars/Olympus', { timeZone: 'Mars/Olympus' }, /time ?zone|\bzone\b/i],
  ])('%s', (_name, bad, names) => {
    const place = { ...grandCanyon, ...bad };
    test('skyDay', () => refused(() => skyDay(place, '2026-10-20'), names));
    test('skyDays', () => refused(() => skyDays(place, '2026-10-20', 2), names));
    test('skyNow', () => refused(() => skyNow(place, noon), names));
  });

  describe.each(['2026-02-30', '10/20/2026', '1950-12-31', '2100-01-01'])('date %s', (date) => {
    test('skyDay', () => refused(() => skyDay(grandCanyon, date), /date/i));
    test('skyDays', () => refused(() => skyDays(grandCanyon, date, 1), /date|first/i));
  });

  test('an invalid Date for at', () => refused(() => skyNow(grandCanyon, new Date('nonsense')), /\bat\b/i));

  test.each([0, 367, 1.5])('count %s', (count) => {
    refused(() => skyDays(grandCanyon, '2026-10-20', count), /count/i);
  });

  test.each(['1951-01-01', '2099-12-31'])('the range edge %s is accepted, with a whole night', (date) => {
    for (const place of [fiordland, utqiagvik]) {
      expect(skyDay(place, date).night.date).toBe(date);
    }
  });

  test.each([1, 366])('count %s is accepted', (count) => {
    expect(skyDays(grandCanyon, '2026-01-01', count)).toHaveLength(count);
  }, 30_000);
});
