// Light or dark: the four choices, and which of the two each comes to right now.

import type { Place } from '../sky';
import { skyNow } from '../sky';

export const MODES = ['dark', 'light', 'system', 'timeOfDay'] as const;
export type Mode = (typeof MODES)[number];
export type Theme = 'light' | 'dark';

export const asMode = (stored: unknown): Mode => MODES.find((mode) => mode === stored) ?? 'timeOfDay';

export function themeFor(mode: Mode, place: Place | null, now: number, systemDark: boolean): Theme {
  if (mode === 'light' || mode === 'dark') return mode;
  if (mode === 'timeOfDay' && place) {
    try {
      return skyNow(place, new Date(now)).sun.isUp ? 'light' : 'dark';
    } catch (error) {
      if (!(error instanceof RangeError)) throw error; // a wrong clock leaves it to the phone
    }
  }
  return systemDark ? 'dark' : 'light';
}
