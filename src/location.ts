import type { Place } from './sky';

export interface Fix extends Place { accuracyM: number; fixedAt: Date }
export type FixFailure = 'denied' | 'unavailable' | 'timeout';
export type Located =
  | { state: 'current'; fix: Fix; saved: boolean }
  | { state: 'saved'; fix: Fix; reason: FixFailure }
  | { state: 'none'; reason: FixFailure };

export function savedFix(storage: Pick<Storage, 'getItem'>): Fix | null {
  throw new Error('not implemented');
}

export function locate(phone: {
  geolocation: Pick<Geolocation, 'getCurrentPosition'>;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  timeZone: () => string; // read when the fix arrives
}): Promise<Located> {
  throw new Error('not implemented');
}
