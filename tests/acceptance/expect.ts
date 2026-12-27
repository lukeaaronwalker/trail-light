// Assertions and places shared by the story 001 acceptance tests. Expected values are the
// story's (USNO); nothing here computes astronomy.
import { expect } from 'vitest';
import type { Crossings, Interval, Place } from '../../src/sky';

const place = (latitude: number, longitude: number, timeZone: string): Place => ({ latitude, longitude, timeZone });

export const grandCanyon = place(36.1, -112.1, 'America/Phoenix');
export const yosemite = place(37.75, -119.6, 'America/Los_Angeles');
export const fairbanks = place(64.8, -147.7, 'America/Anchorage');
export const nenana = place(64.8, -148.1, 'America/Anchorage');
export const kotzebue = place(66.9, -162.6, 'America/Nome');
export const utqiagvik = place(71.3, -156.8, 'America/Anchorage');
export const longyearbyen = place(78.2, 15.6, 'Arctic/Longyearbyen');
export const fiordland = place(-44.7, 167.9, 'Pacific/Auckland');
export const santiago = place(-33.5, -70.5, 'America/Santiago');

/** Within 60 seconds of the USNO minute. `expected` is ISO 8601 with its offset. */
export function near(actual: Date | null | undefined, expected: string, what = 'instant'): void {
  expect(actual, `${what}: expected ${expected}`).toBeInstanceOf(Date);
  const off = (actual!.getTime() - Date.parse(expected)) / 1000;
  expect(Math.abs(off), `${what}: ${actual!.toISOString()} is ${off} s from ${expected}`).toBeLessThanOrEqual(60);
}

function allNear(actual: Date[], expected: string[], what: string): void {
  const got = actual.map((d) => d.toISOString()).join(', ');
  expect(actual.length, `${what}: got [${got}], expected [${expected.join(', ')}]`).toBe(expected.length);
  expected.forEach((e, i) => near(actual[i], e, `${what}[${i}]`));
}

export function crosses(c: Crossings, expected: { rises: string[]; sets: string[] }, what: string): void {
  expect(c.state, `${what} state`).toBe('crosses');
  if (c.state !== 'crosses') return;
  allNear(c.rises, expected.rises, `${what} rises`);
  allNear(c.sets, expected.sets, `${what} sets`);
}

/** A Date end is a window edge and must match exactly; a string is a USNO time. */
export function intervals(actual: Interval[], expected: [string | Date, string | Date][], what: string): void {
  const got = actual.map((i) => `${i.start.toISOString()} → ${i.end.toISOString()}`).join('; ');
  expect(actual.length, `${what}: got [${got}]`).toBe(expected.length);
  expected.forEach(([start, end], n) => {
    for (const [value, want, side] of [[actual[n]!.start, start, 'start'], [actual[n]!.end, end, 'end']] as const) {
      if (typeof want === 'string') near(value, want, `${what}[${n}].${side}`);
      else expect(value, `${what}[${n}].${side} is the window edge`).toEqual(want);
    }
  });
}

export function illuminated(actual: number, expected: number): void {
  expect(Math.abs(actual - expected), `illuminated ${actual}, expected ${expected}`).toBeLessThanOrEqual(0.02);
}
