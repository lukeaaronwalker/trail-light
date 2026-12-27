// The phone's position: ask for one fix, keep the last good one, and say which the caller got.
// Browser services are passed in. No watching, and no finding a place by name.

import { assertPlace } from './civilTime';
import type { Place } from './sky';

const KEY = 'trail-light.fix';

// GPS is the only source without a signal, hence high accuracy. Sunrise moves about a minute per
// 20 km, so a fix 10 minutes old is still right.
const OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 30_000, maximumAge: 600_000 };

// GeolocationPositionError codes 1, 2 and 3.
const FAILURES: Record<number, FixFailure> = { 1: 'denied', 2: 'unavailable', 3: 'timeout' };

export interface Fix extends Place { accuracyM: number; fixedAt: Date }
export type FixFailure = 'denied' | 'unavailable' | 'timeout';
export type Located =
  | { state: 'current'; fix: Fix; saved: boolean }
  | { state: 'saved'; fix: Fix; reason: FixFailure }
  | { state: 'none'; reason: FixFailure };

export function savedFix(storage: Pick<Storage, 'getItem'>): Fix | null {
  try {
    const stored = JSON.parse(storage.getItem(KEY) ?? 'null');
    const { latitude, longitude, timeZone, accuracyM, fixedAt } = stored;
    const fix = { latitude, longitude, timeZone, accuracyM, fixedAt: new Date(fixedAt) };
    assertPlace(fix);
    const whole = Number.isFinite(accuracyM)
      && typeof fixedAt === 'string' && !Number.isNaN(fix.fixedAt.getTime());
    return whole ? fix : null;
  } catch {
    return null; // unreadable or damaged is the same as never saved
  }
}

export function locate(phone: {
  geolocation: Pick<Geolocation, 'getCurrentPosition'>;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  timeZone: () => string; // read when the fix arrives
}): Promise<Located> {
  return new Promise((resolve) => {
    const fail = (reason: FixFailure) => {
      const fix = savedFix(phone.storage);
      resolve(fix ? { state: 'saved', fix, reason } : { state: 'none', reason });
    };
    phone.geolocation.getCurrentPosition(
      ({ coords, timestamp }) => {
        let timeZone: string;
        try {
          timeZone = phone.timeZone();
        } catch {
          fail('unavailable'); // a position with no zone gives no local times
          return;
        }
        const fix: Fix = {
          latitude: coords.latitude,
          longitude: coords.longitude,
          timeZone,
          accuracyM: coords.accuracy,
          fixedAt: new Date(timestamp),
        };
        let saved = true;
        try {
          assertPlace(fix); // an unusable fix must not replace a good one
          phone.storage.setItem(KEY, JSON.stringify(fix));
        } catch {
          saved = false;
        }
        resolve({ state: 'current', fix, saved });
      },
      ({ code }) => fail(FAILURES[code] ?? 'unavailable'),
      OPTIONS,
    );
  });
}
