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
  signal?: AbortSignal; // aborted, the request never answers and saves nothing
}): Promise<Located> {
  return new Promise((resolve) => {
    const fail = (reason: FixFailure) => {
      if (phone.signal?.aborted) return;
      const fix = savedFix(phone.storage);
      resolve(fix ? { state: 'saved', fix, reason } : { state: 'none', reason });
    };
    phone.geolocation.getCurrentPosition(
      ({ coords, timestamp }) => {
        if (phone.signal?.aborted) return;
        let fix: Fix;
        try {
          fix = {
            latitude: coords.latitude,
            longitude: coords.longitude,
            timeZone: phone.timeZone(),
            accuracyM: coords.accuracy,
            fixedAt: new Date(timestamp),
          };
          assertPlace(fix);
        } catch {
          fail('unavailable'); // no sky can be calculated from it, so it is no fix
          return;
        }
        let saved = true;
        try {
          phone.storage.setItem(KEY, JSON.stringify(fix));
        } catch {
          saved = false; // full or blocked storage still leaves a usable fix
        }
        resolve({ state: 'current', fix, saved });
      },
      ({ code }) => fail(FAILURES[code] ?? 'unavailable'),
      OPTIONS,
    );
  });
}
