import { describe, expect, it } from 'vitest';
import { locate, savedFix, type Fix } from '../../src/location';

const timestamp = Date.parse('2026-10-20T23:55:00Z');

function memory() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

const answering: Pick<Geolocation, 'getCurrentPosition'> = {
  getCurrentPosition: (ok) =>
    ok({ coords: { latitude: 36.1, longitude: -112.1, accuracy: 25 }, timestamp } as GeolocationPosition),
};
const failing = (code: number): Pick<Geolocation, 'getCurrentPosition'> => ({
  getCurrentPosition: (_ok, fail) => fail!({ code } as GeolocationPositionError),
});

const fix: Fix = {
  latitude: 36.1, longitude: -112.1, timeZone: 'America/Phoenix',
  accuracyM: 25, fixedAt: new Date(timestamp),
};

describe('locate', () => {
  it('saves a new fix, and offers it with its own zone when GPS then fails', async () => {
    const storage = memory();
    const first = await locate({ geolocation: answering, storage, timeZone: () => 'America/Phoenix' });
    expect(first).toEqual({ state: 'current', fix, saved: true });
    expect(savedFix(storage)).toEqual(fix);
    for (const [code, reason] of [[1, 'denied'], [2, 'unavailable'], [3, 'timeout']] as const) {
      const later = await locate({ geolocation: failing(code), storage, timeZone: () => 'America/Chicago' });
      expect(later).toEqual({ state: 'saved', fix, reason });
    }
  });

  it('still answers when storage throws', async () => {
    const broken = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('full'); },
    };
    const timeZone = () => 'America/Phoenix';
    expect(await locate({ geolocation: answering, storage: broken, timeZone }))
      .toEqual({ state: 'current', fix, saved: false });
    expect(await locate({ geolocation: failing(3), storage: broken, timeZone }))
      .toEqual({ state: 'none', reason: 'timeout' });
  });
});

describe('savedFix', () => {
  const stored = { ...fix, fixedAt: fix.fixedAt.toISOString() };

  it.each([
    'not json', 'null', '{}',
    JSON.stringify({ ...stored, fixedAt: undefined }),
    JSON.stringify({ ...stored, accuracyM: undefined }),
    JSON.stringify({ ...stored, latitude: 91 }),
    JSON.stringify({ ...stored, latitude: '36.1' }),
    JSON.stringify({ ...stored, timeZone: 'Mars/Olympus' }),
    JSON.stringify({ ...stored, timeZone: undefined }),
  ])('treats %s as nothing saved', (text) => {
    expect(savedFix({ getItem: () => text })).toBeNull();
  });
});
