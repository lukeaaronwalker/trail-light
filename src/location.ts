// The one place kept on the phone: a GPS fix or a place typed in, whichever came last. Also asks for
// a fix and says which place the caller got. Browser services are passed in. No watching, and no
// finding a place by name.

import { assertPlace } from './civilTime';
import type { Place } from './sky';

const KEY = 'trail-light.fix';
// A zone picked by hand, which outlasts the place it was picked for. None: a fix takes the phone's.
const ZONE_KEY = 'trail-light.zone';

// GPS is the only source without a signal, hence high accuracy. Sunrise moves about a minute per
// 20 km, so a fix 10 minutes old is still right.
const OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 30_000, maximumAge: 600_000 };

// GeolocationPositionError codes 1, 2 and 3.
const FAILURES: Record<number, FixFailure> = { 1: 'denied', 2: 'unavailable', 3: 'timeout' };

export interface Fix extends Place { accuracyM: number; fixedAt: Date }
/** A place typed in. It has no age, since it was never known to be where the phone is. */
export interface Entered extends Place { enteredByHand: true }
export type Spot = Fix | Entered;
export const isEntered = (spot: Spot): spot is Entered => 'enteredByHand' in spot;
export type FixFailure = 'denied' | 'unavailable' | 'timeout';
export type Located =
  | { state: 'current'; fix: Fix; saved: boolean }
  | { state: 'saved'; fix: Spot; reason: FixFailure }
  | { state: 'none'; reason: FixFailure };

/** Keeps a typed place in the fix's stead; false where storage refuses. */
export function saveSpot(storage: Pick<Storage, 'setItem'>, spot: Spot): boolean {
  try {
    storage.setItem(KEY, JSON.stringify(spot));
    return true;
  } catch {
    return false; // full or blocked storage still leaves a usable place
  }
}

export function savedZone(storage: Pick<Storage, 'getItem'>): string | null {
  try {
    return storage.getItem(ZONE_KEY) || null;
  } catch {
    return null;
  }
}

/** Where storage refuses, the pick lasts only as long as the place on screen. */
export function keepZone(storage: Pick<Storage, 'setItem'>, zone: string | null): void {
  try {
    storage.setItem(ZONE_KEY, zone ?? '');
  } catch { /* nothing to keep it in */ }
}

export function savedFix(storage: Pick<Storage, 'getItem'>): Spot | null {
  try {
    const stored = JSON.parse(storage.getItem(KEY) ?? 'null');
    const { latitude, longitude, timeZone, accuracyM, fixedAt, enteredByHand } = stored;
    if (enteredByHand === true) {
      const entered: Entered = { latitude, longitude, timeZone, enteredByHand };
      assertPlace(entered);
      return entered;
    }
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
  timeZone: (longitude: number) => string; // read when the fix arrives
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
            timeZone: phone.timeZone(coords.longitude),
            accuracyM: coords.accuracy,
            fixedAt: new Date(timestamp),
          };
          assertPlace(fix);
        } catch {
          fail('unavailable'); // no sky can be calculated from it, so it is no fix
          return;
        }
        resolve({ state: 'current', fix, saved: saveSpot(phone.storage, fix) });
      },
      ({ code }) => fail(FAILURES[code] ?? 'unavailable'),
      OPTIONS,
    );
  });
}
