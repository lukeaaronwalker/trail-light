// A typed place: latitude and longitude in decimal degrees, degrees and minutes, or degrees,
// minutes and seconds, and whether a time zone can belong there. Pure: it reads no clock or screen.
// No UTM, MGRS, place names or map links.

import { offsetHours } from '../civilTime';
import { degreesText, offsetText } from './words';

const SHAPE = "Enter latitude and longitude, like 36.100, -112.100 or 36° 6.0' N, 112° 6.0' W.";
const LATITUDE = 'Latitude comes first and goes from 90 south to 90 north.';
const LONGITUDE = 'Longitude goes from 180 west to 180 east.';
const NO_ZONE = 'Choose the time zone there.';

export type Coordinates = { latitude: number; longitude: number } | { error: string };

interface Part { value: string; mark: string }
/** One of the pair: its numbers, degrees first, and its letter if it has one. */
interface Group { letter: string; parts: Part[] }

// A number may not run into another, or `36.1.5` would read as two.
const TOKEN = /\s*(?:(-?(?:\d+(?:\.\d*)?|\.\d+))(?![\d.])\s*([°'"]?)|([NSEW])|(,))\s*/y;

/** The two groups, parted by their letters, else by the comma, else in half. */
function groups(text: string): [Group, Group] | null {
  // A phone's keyboard offers look-alikes of the degree sign, and a paste may end its sentence.
  const clean = text.toUpperCase().replace(/[º˚]/g, '°').replace(/[‘’′]/g, "'").replace(/''|[“”″]/g, '"')
    .replace(/−/g, '-').replace(/;/g, ',').trim().replace(/\.$/, '').replace(/^\(([^()]*)\)$/, '$1').trim();
  const numbers: Part[] = [];
  const letters: { letter: string; before: number }[] = [];
  const commas: number[] = []; // how many numbers each follows
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < clean.length) {
    const found = TOKEN.exec(clean);
    if (!found) return null;
    const [, value, mark = '', letter, comma] = found;
    if (value !== undefined) numbers.push({ value, mark });
    else if (letter) letters.push({ letter, before: numbers.length });
    else if (comma) commas.push(numbers.length);
  }
  if (commas.length > 1 || (letters.length !== 0 && letters.length !== 2)) return null;
  const [first, second] = letters;
  let split = commas[0] ?? numbers.length / 2;
  if (first && second) {
    // Either each letter leads its numbers or each follows them.
    if (first.before === 0) split = second.before;
    else if (second.before === numbers.length) split = first.before;
    else return null;
  }
  if (commas.length && commas[0] !== split) return null;
  return [
    { letter: first?.letter ?? '', parts: numbers.slice(0, split) },
    { letter: second?.letter ?? '', parts: numbers.slice(split) },
  ];
}

/** A group in degrees, signed by its text, so that -0 6.0 is south; null if it is no angle. */
function degrees({ letter, parts }: Group): number | null {
  const signed = parts[0]?.value.startsWith('-') ?? false;
  if (letter && signed) return null;
  let total = 0;
  for (const [i, { value, mark }] of parts.entries()) {
    if (mark && mark !== `°'"`[i]) return null;
    if (i < parts.length - 1 && value.includes('.')) return null;
    if (i > 0 && (value.startsWith('-') || Number(value) >= 60)) return null;
    total += Math.abs(Number(value)) / 60 ** i;
  }
  return signed || letter === 'S' || letter === 'W' ? -total : total;
}

export function readCoordinates(text: string): Coordinates {
  const pair = groups(text);
  if (!pair) return { error: SHAPE };
  let [first, second] = pair;
  const { length } = first.parts;
  if (length < 1 || length > 3 || second.parts.length !== length) return { error: SHAPE };
  if (first.letter) {
    if ('EW'.includes(first.letter)) [first, second] = [second, first];
    if (!'NS'.includes(first.letter) || !'EW'.includes(second.letter)) return { error: SHAPE };
  }
  const latitude = degrees(first);
  const longitude = degrees(second);
  if (latitude === null || longitude === null) return { error: SHAPE };
  if (Math.abs(latitude) > 90) return { error: LATITUDE };
  if (Math.abs(longitude) > 180) return { error: LONGITUDE };
  return { latitude, longitude };
}

/**
 * Why the zone can't be the place's, or null. Its clocks and the sun's time there may be 4 hours
 * apart, counted round the clock, which catches a missing minus sign in the Americas.
 */
export function zoneMisfit(longitude: number, timeZone: string, now: number): string | null {
  const apart = (((offsetHours(timeZone, now) - longitude / 15) % 24) + 24) % 24;
  if (Math.min(apart, 24 - apart) <= 4) return null;
  const [, where] = degreesText(0, longitude).split(', ');
  return `${offsetText(timeZone, now)} doesn't fit ${where}. Check the time zone, and the minus sign or W.`;
}

/** What the form's two fields come to: a place, or what is wrong under each. */
export function readPlace(typed: string, timeZone: string, now: number):
  | { place: { latitude: number; longitude: number; timeZone: string } }
  | { coordinatesError: string; zoneError: string } {
  const read = readCoordinates(typed);
  const zoneError = !timeZone ? NO_ZONE : 'error' in read ? '' : zoneMisfit(read.longitude, timeZone, now) ?? '';
  if ('error' in read) return { coordinatesError: read.error, zoneError };
  return zoneError ? { coordinatesError: '', zoneError } : { place: { ...read, timeZone } };
}
