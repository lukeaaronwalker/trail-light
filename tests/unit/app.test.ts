// The drawing and wording logic of the screens. Expected values are worked from story 002.

import { describe, expect, test } from 'vitest';
import { themeFor } from '../../src/app/appearance';
import { daylightLeft, dialAngle, moonArcs, ringLayers } from '../../src/app/dial';
import { dayLabel, moveMonth } from '../../src/app/planner';
import { ageText, center, showsList, todayParts } from '../../src/app/today';
import { countdownText, lengthText, moonHeading, moonUpText, zoneFor } from '../../src/app/words';
import type { Fix } from '../../src/location';
import { skyDay, skyNow, type Place } from '../../src/sky';

const place = (latitude: number, longitude: number, timeZone: string): Place => ({ latitude, longitude, timeZone });
const canyon = place(36.1, -112.1, 'America/Phoenix');
const yosemite = place(37.75, -119.6, 'America/Los_Angeles');
const kotzebue = place(66.9, -162.6, 'America/Nome');
const utqiagvik = place(71.3, -156.8, 'America/Anchorage');

const ms = (iso: string) => Date.parse(iso);
const sky = (at: Place, iso: string) => skyNow(at, new Date(iso));

describe('lengths and countdowns', () => {
  test('a length is minutes, then hours and minutes, or none', () => {
    expect([0, 46, 461, 1440].map((m) => lengthText(m * 60_000))).toEqual(['none', '46m', '7h 41m', '24h 0m']);
  });
  test('a countdown runs from the clock minute to the shown minute', () => {
    const sunset = new Date('2026-10-20T17:45:40-07:00'); // shown as 5:46
    expect(countdownText(sunset, ms('2026-10-20T17:00:59-07:00'))).toBe('46m');
    expect(countdownText(sunset, ms('2026-10-20T17:46:30-07:00'))).toBe('under 1m');
    expect(countdownText(sunset, ms('2026-10-20T17:47:00-07:00'))).toBeNull();
  });
  test('a fix ages in minutes, hours and then days', () => {
    const fixed = new Date('2026-10-20T00:00:00Z');
    expect([9, 25, 15 * 60, 47 * 60, 72 * 60].map((m) => ageText(fixed, fixed.getTime() + m * 60_000)))
      .toEqual(['just now', '25m ago', '15h ago', '47h ago', '3d ago']);
  });
});

describe('the zone label', () => {
  const labelFor = (at: Place, date: string) => zoneFor(at.timeZone, skyDay(at, date).night).label;

  test('is the abbreviation, or the name where there is only an offset, with the offset', () => {
    expect(labelFor(canyon, '2026-07-15')).toBe('MST, UTC−7');
    expect(labelFor(yosemite, '2026-12-15')).toBe('PST, UTC−8');
    expect(labelFor(place(-44.7, 167.9, 'Pacific/Auckland'), '2026-12-27')).toBe('New Zealand Daylight Time, UTC+13');
    expect(labelFor(place(27.99, 86.93, 'Asia/Kathmandu'), '2026-12-27')).toBe('Nepal Time, UTC+5:45');
  });
  test('names both zones on the night the clocks change, and each time then carries its own', () => {
    const zone = zoneFor(yosemite.timeZone, skyDay(yosemite, '2026-10-31').night);
    expect(zone.label).toBe('PDT, UTC−7, then PST, UTC−8');
    expect(zone.suffix(ms('2026-10-31T18:01:00-07:00'))).toBe(' PDT');
    expect(zone.suffix(ms('2026-11-01T06:24:00-08:00'))).toBe(' PST');
  });
});

describe('the dial', () => {
  test('counts elapsed hours from midnight on the night the clocks change', () => {
    const night = skyDay(yosemite, '2026-10-31').night;
    const angle = dialAngle(yosemite.timeZone, night);
    expect(angle(ms('2026-11-01T08:30:00Z'))).toBeCloseTo(22.5); // 1:30 PDT
    const at = (degrees: number) => ringLayers(yosemite.timeZone, night)
      .filter((arc) => ((degrees - arc.from + 360) % 360) < arc.sweep).at(-1)!.shade;
    expect([at(109), at(113)]).toEqual(['civil', 'day']); // sunrise 7 h 24 m after midnight
  });
  test('draws a moon up in two parts as two arcs', () => {
    const night = skyDay(kotzebue, '2026-03-21').night;
    const arcs = moonArcs(kotzebue.timeZone, night, ms('2026-03-21T23:00:00-08:00'));
    const painted = (degrees: number) => arcs.some((a) => ((degrees - a.from + 360) % 360) < a.sweep);
    expect([painted(60), painted(85), painted(111)]).toEqual([true, false, true]);
    expect(arcs.map((a) => a.passed)).toEqual([true, false, false]);
  });
  test('goes all the way round with daylight left when the sun does not set', () => {
    const now = ms('2026-06-21T12:00:00-08:00');
    const { night, sun } = sky(utqiagvik, '2026-06-21T12:00:00-08:00');
    expect(daylightLeft(utqiagvik.timeZone, night, sun, now)!.sweep).toBe(360);
    expect(moonArcs(utqiagvik.timeZone, night, now)).toEqual([]);
  });
});

describe('the moon row', () => {
  const heading = (at: Place, iso: string) => {
    const { night } = sky(at, iso);
    return moonHeading(night, ms(iso), at.timeZone, zoneFor(at.timeZone, night));
  };
  test('says what is in question now', () => {
    expect(heading(canyon, '2026-10-21T02:30:00-07:00')).toBe('No more moonlight tonight');
    expect(heading(canyon, '2026-11-08T20:00:00-07:00')).toBe('No moonlight tonight');
    expect(heading(utqiagvik, '2026-06-21T12:00:00-08:00')).toBe("It doesn't get dark tonight");
    expect(heading(yosemite, '2026-10-31T20:00:00-07:00')).toMatch(/^Moonlight from 11:(19|20|21) PM PDT for 7h 3\dm$/);
    expect(heading(kotzebue, '2026-03-21T23:00:00-08:00')).toMatch(/^Moonlight for 5h 2\dm more$/);
  });
  test('joins two stretches the moon is up', () => {
    const { night } = skyDay(kotzebue, '2026-03-21');
    expect(moonUpText(night, kotzebue.timeZone, zoneFor(kotzebue.timeZone, night)))
      .toMatch(/^Up until 4:2\d AM, then from (6:59|7:00|7:01) AM$/);
  });
});

describe('Today', () => {
  test('lists what is ahead only once no dusk is left and a dawn is', () => {
    const listAt = (iso: string) => showsList(sky(canyon, iso), ms(iso));
    expect(['2026-10-20T17:00:00-07:00', '2026-10-20T17:50:00-07:00', '2026-10-20T21:30:00-07:00'].map(listAt))
      .toEqual([false, false, true]);
  });
  test('says there is no sunrise in polar night', () => {
    const now = '2026-12-21T12:00:00-09:00';
    const found = sky(utqiagvik, now);
    expect(center(found, ms(now), utqiagvik.timeZone, zoneFor(utqiagvik.timeZone, found.night)))
      .toEqual(['Sun is down', 'No sunrise', 'in the next 48 hours']);
  });
  test('says the clock is wrong outside the years the sky covers', () => {
    const fix: Fix = { ...canyon, accuracyM: 5, fixedAt: new Date(0) };
    expect(todayParts(fix, ms('2101-06-01T00:00:00Z'), null).dial).toContain("Check the phone's clock");
  });
});

describe('the planner', () => {
  test('moves a month, keeping the day or taking the last, within 1951 to 2099', () => {
    expect(moveMonth('2027-01-31', 1)).toBe('2027-02-28');
    expect(moveMonth('2027-03-15', -1)).toBe('2027-02-15');
    expect(moveMonth('1951-01-10', -1)).toBeNull();
    expect(moveMonth('2099-12-10', 1)).toBeNull();
  });
  test('labels a day with its moonlight', () => {
    expect(dayLabel(skyDay(canyon, '2026-10-20').night)).toMatch(/^Tue, Oct 20\. 7h 4\dm of moonlight, 7\d% lit$/);
  });
});

describe('appearance', () => {
  const theme = (at: Place | null, iso: string, systemDark = false) => themeFor('timeOfDay', at, ms(iso), systemDark);
  test('time of day is light while the sun is up', () => {
    expect([theme(canyon, '2026-10-20T17:44:00-07:00'), theme(canyon, '2026-10-20T17:48:00-07:00')])
      .toEqual(['light', 'dark']);
    expect(theme(utqiagvik, '2026-06-21T00:00:00-08:00', true)).toBe('light');
  });
  test('with no place it follows the phone', () => {
    expect(theme(null, '2026-10-20T12:00:00-07:00', true)).toBe('dark');
  });
});
