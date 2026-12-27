export type CivilDate = string; // 'YYYY-MM-DD', as <input type="date"> gives it
export interface Place { latitude: number; longitude: number; timeZone: string }
export interface Interval { start: Date; end: Date }
export type Crossings = // of one level, within one window
  | { state: 'crosses'; rises: Date[]; sets: Date[] }
  | { state: 'staysAbove' }
  | { state: 'staysBelow' };
export interface SkyWindow {
  date: CivilDate; start: Date; end: Date; // [start, end)
  sun: { horizon: Crossings; civil: Crossings; nautical: Crossings; astronomical: Crossings };
  moon: Crossings;
}
export interface SkyDay extends SkyWindow { daylight: Interval[]; night: Night }
export interface Night extends SkyWindow {
  dark: Interval[]; moonlit: Interval[];
  phase: { name: PhaseName; illuminated: number }; // 0 to 1
}
export type PhaseName =
  | 'new' | 'waxingCrescent' | 'firstQuarter' | 'waxingGibbous'
  | 'full' | 'waningGibbous' | 'lastQuarter' | 'waningCrescent';
export interface UpOrDown { isUp: boolean; until: Date | null } // null: no change within 48 hours
export interface SkyNow { date: CivilDate; sun: UpOrDown; moon: UpOrDown; night: Night }

export function skyDay(place: Place, date: CivilDate): SkyDay {
  throw new Error('not implemented');
}

export function skyDays(place: Place, first: CivilDate, count: number): SkyDay[] {
  throw new Error('not implemented');
}

export function skyNow(place: Place, at: Date): SkyNow {
  throw new Error('not implemented');
}
