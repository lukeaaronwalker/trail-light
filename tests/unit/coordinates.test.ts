// Reading a typed place and judging its zone. Expected values are worked from story 003.

import { describe, expect, test } from 'vitest';
import { readCoordinates, readPlace, zoneMisfit } from '../../src/app/coordinates';
import { zoneAfterEdit, zoneChoices } from '../../src/app/enterScreen';

const now = Date.parse('2026-10-20T17:00:00-07:00');

describe('reading coordinates', () => {
  test('takes the sign from the text, so that no degrees can still be south', () => {
    expect(readCoordinates('-0 6.0, 10 0')).toEqual({ latitude: -0.1, longitude: 10 });
  });

  test('parts the pair by the letters, the comma, or in half', () => {
    for (const typed of ['112.1W 36.1N', 'n36.1w112.1', '36.1,-112.1', '(36 6, -112 6)']) {
      expect(readCoordinates(typed), typed).toEqual({ latitude: 36.1, longitude: -112.1 });
    }
  });

  test.each([
    '36 6, -112', // unequal
    '36.5 6, -112 6', // a decimal before the last number
    '36 60, -112 0', // minutes of 60
    "36' 6°, -112° 6'", // marks out of order
    'N 36.1 112.1 W', // a letter each side of its numbers
    '36.1, -112.1,',
  ])('refuses %s', (typed) => {
    expect(readCoordinates(typed)).toHaveProperty('error');
  });
});

describe('the zone fit', () => {
  test('is 4 hours either way, counted round the clock', () => {
    // UTC−7: 112.1° E is 9.47 hours from it by the sun, 112.1° W half an hour.
    expect(zoneMisfit(-112.1, 'America/Phoenix', now)).toBeNull();
    expect(zoneMisfit(112.1, 'America/Phoenix', now))
      .toBe("UTC−7 doesn't fit 112.100° E. Check the time zone, and the minus sign or W.");
    expect(zoneMisfit(-171.8, 'Pacific/Auckland', now)).toBeNull();
  });

  test('is judged only once there is a longitude', () => {
    expect(readPlace('36.1', 'America/Phoenix', now)).toMatchObject({ zoneError: '' });
    expect(readPlace('36.1', '', now)).toMatchObject({ zoneError: 'Choose the time zone there.' });
  });
});

describe('look-alike marks and run-together numbers', () => {
  test.each(['36º 6.0\', -112˚ 6.0\'', "36 6' 0'', -112 6' 0''", '36.1; -112.1', '36.1, -112.1.', '(36.1, -112.1).'])(
    'reads %s', (typed) => {
      expect(readCoordinates(typed)).toEqual({ latitude: 36.1, longitude: -112.1 });
    });
  test.each(['36.1.5', '36.1.5, -112.1', '36.1 -112.1.5'])('refuses %s', (typed) => {
    expect(readCoordinates(typed)).toHaveProperty('error');
  });
});

describe('the zone while coordinates are edited', () => {
  const chicago = 'America/Chicago';

  test('stays for a place it can belong to', () => {
    expect(zoneAfterEdit(-112.1, chicago, '', now)).toEqual({ zone: chicago, dropped: '' });
  });

  test('goes where it cannot belong, and comes back with a place it fits', () => {
    expect(zoneAfterEdit(15.6, chicago, '', now)).toEqual({ zone: '', dropped: chicago });
    expect(zoneAfterEdit(-112.1, '', chicago, now)).toEqual({ zone: chicago, dropped: '' });
  });
});

describe('the zone list', () => {
  const offset = (label: string) => Number(label.split('UTC')[1]!.replace('−', '-').replace(':', '.'));

  test("starts with the phone's, then the usual ones and all of them, each west to east", () => {
    const [phone, ...rest] = zoneChoices(now, 'America/Chicago').map(({ label }) => label);
    expect(phone).toBe('This phone: Chicago, UTC−5');
    for (const group of [rest.slice(0, 7), rest.slice(7)]) {
      expect(group.map(offset)).toEqual(group.map(offset).sort((a, b) => a - b));
    }
    expect(rest[0]).toBe('Hawaii, UTC−10');
  });
});
