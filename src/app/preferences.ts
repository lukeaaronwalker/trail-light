// The settings kept on the phone: each one's values and the one it starts with. Anything else that
// is stored, or nothing readable, counts as never chosen. The place is kept by location.ts.

import { LEVELS } from './table';
import { MODES } from './appearance';

const SETTINGS = {
  appearance: { values: MODES, initial: 'timeOfDay' },
  findOnOpen: { values: ['on', 'off'], initial: 'on' },
  hand: { values: ['left', 'right'], initial: 'right' },
  focus: { values: LEVELS.map(({ level }) => level), initial: 'horizon' },
} as const;

type Name = keyof typeof SETTINGS;
export type Preferences = { -readonly [N in Name]: (typeof SETTINGS)[N]['values'][number] };

const key = (name: Name) => `trail-light.${name}`;

const valid = <N extends Name>(name: N, value: unknown): Preferences[N] =>
  ((SETTINGS[name].values as readonly unknown[]).includes(value) ? value : SETTINGS[name].initial) as Preferences[N];

export function loadPreferences(storage: Pick<Storage, 'getItem'>): Preferences {
  const read = <N extends Name>(name: N) => {
    try {
      return valid(name, storage.getItem(key(name)));
    } catch {
      return valid(name, null);
    }
  };
  return { appearance: read('appearance'), findOnOpen: read('findOnOpen'), hand: read('hand'), focus: read('focus') };
}

export const isPreference = (name: string): name is Name => Object.hasOwn(SETTINGS, name);

/** Applies a choice to `preferences` at once; where storage refuses it lasts until the app closes. */
export function choose(storage: Pick<Storage, 'setItem'>, preferences: Preferences, name: Name, value: string): void {
  Object.assign(preferences, { [name]: valid(name, value) });
  try {
    storage.setItem(key(name), preferences[name]);
  } catch { /* kept in memory only */ }
}
