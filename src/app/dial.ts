// The 24-hour dial as SVG, at both sizes. One turn is 24 hours of elapsed time, clockwise, with the
// start of the next date at the bottom, so arcs are true lengths on days of 23 and 25 hours.
// It draws the engine's intervals and finds no crossing of its own.

import { startOfDay, addDays } from '../civilTime';
import { above, type Interval, type Level, type Night, type SkyDay, type SkyWindow } from '../sky';
import { levelNames, missingNames } from './table';
import { clockText, shownMinute, type Zone, timeText } from './words';

const HOUR = 3_600_000;

export interface Arc { from: number; sweep: number } // degrees clockwise from the bottom

/** Where an instant falls on the dial of one night, or of the day before it. */
export function dialAngle(timeZone: string, night: { date: string }): (ms: number) => number {
  const midnight = startOfDay(timeZone, addDays(night.date, 1));
  return (ms) => ((((ms - midnight) / HOUR) * 15) % 360 + 360) % 360;
}

function arcOf(angle: (ms: number) => number, start: number, end: number): Arc {
  return { from: angle(start), sweep: Math.min(360, ((end - start) / HOUR) * 15) };
}

// A window is a few seconds either side of 24 hours. Intervals that run to its edge are drawn past it,
// so no sliver of another color shows at noon or midnight.
const SEAM = HOUR / 6;

function levelArcs(angle: (ms: number) => number, window: Interval, intervals: Interval[]): Arc[] {
  return intervals.map(({ start, end }) => arcOf(
    angle,
    start.getTime() - (start.getTime() === window.start.getTime() ? SEAM : 0),
    end.getTime() + (end.getTime() === window.end.getTime() ? SEAM : 0),
  ));
}

const LEVELS = [['astronomical', 'astro'], ['nautical', 'nautical'], ['civil', 'civil'], ['horizon', 'day']] as const;
export type Shade = 'dark' | 'astro' | 'nautical' | 'civil' | 'day';

/** The ring as layers, each painted over the one before. */
export function ringLayers(timeZone: string, window: SkyWindow): (Arc & { shade: Shade })[] {
  const angle = dialAngle(timeZone, window);
  return [
    { shade: 'dark', from: 0, sweep: 360 },
    ...LEVELS.flatMap(([level, shade]) =>
      levelArcs(angle, window, above(window.sun[level], window)).map((arc) => ({ ...arc, shade }))),
  ];
}

/** From now to sunset, while the sun is up: all the way round if it doesn't set. */
export function daylightLeft(
  timeZone: string, night: Night, sun: { isUp: boolean; until: Date | null }, now: number,
): Arc | null {
  if (!sun.isUp) return null;
  const end = Math.min(sun.until?.getTime() ?? Infinity, now + 24 * HOUR);
  return arcOf(dialAngle(timeZone, night), now, end);
}

/** The night's moon stretches, parted at `now` into what has passed and what is to come. */
export function moonArcs(timeZone: string, night: Night, now: number): (Arc & { passed: boolean })[] {
  const angle = dialAngle(timeZone, night);
  return night.moonArc.flatMap(({ start, end }) => {
    const from = start.getTime();
    const to = end.getTime();
    const split = Math.min(Math.max(now, from), to);
    return [[from, split, true], [split, to, false]].flatMap(([a, b, passed]) =>
      (b as number) > (a as number)
        ? [{ ...arcOf(angle, a as number, b as number), passed: passed as boolean }]
        : []);
  });
}

/** A circle's stroke from an angle, so a full turn draws too, which an arc path would not. */
function stroke(center: number, radius: number, width: number, { from, sweep }: Arc, look: string): string {
  const dash = sweep < 360 ? ` stroke-dasharray="${sweep.toFixed(2)} 360"` : '';
  return `<circle class="${look}" cx="${center}" cy="${center}" r="${radius}" fill="none" `
    + `stroke-width="${+width.toFixed(2)}" pathLength="360"${dash} `
    + `transform="rotate(${(90 + from).toFixed(2)} ${center} ${center})"/>`;
}

/** The same arc a little longer at both ends and wider, to outline it. */
const grown = ({ from, sweep }: Arc, degrees: number): Arc =>
  ({ from: from - degrees, sweep: Math.min(360, sweep + 2 * degrees) });

function point(radius: number, angle: number): [number, number] {
  const radians = (angle * Math.PI) / 180;
  return [175 - radius * Math.sin(radians), 175 + radius * Math.cos(radians)];
}

/** Where a label on the rim is written: its baseline point and which end of it sits there. */
function place(radius: number, angle: number): { x: number; y: number; anchor: 'start' | 'middle' | 'end' } {
  const [x, y] = point(radius, angle);
  const anchor = x > 179 ? 'start' : x < 171 ? 'end' : 'middle';
  // Below the center the text hangs from its point; above, it sits on it.
  const dy = 5 + 4 * Math.cos((angle * Math.PI) / 180);
  return { x, y: y + dy, anchor };
}

function text(radius: number, angle: number, words: string, look: string): string {
  const { x, y, anchor } = place(radius, angle);
  return `<text class="${look}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}">${words}</text>`;
}

const RIM_RADIUS = 149;

/** Whether two rim times would run into each other; 9 a character and 19 high in the 350 box. */
function collide(a: { angle: number; words: string }, b: { angle: number; words: string }): boolean {
  const [p, q] = [a, b].map(({ angle, words }) => {
    const { x, y, anchor } = place(RIM_RADIUS, angle);
    const width = 9 * words.length;
    const left = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2;
    return { left, right: left + width, y };
  }) as [{ left: number; right: number; y: number }, { left: number; right: number; y: number }];
  return p.left < q.right && q.left < p.right && Math.abs(p.y - q.y) < 19;
}

/** The focus's dusk and dawn round the rim, each moved away from the other until both read. */
export function rimTimes(timeZone: string, night: Night, focus: Level): { angle: number; words: string }[] {
  const angle = dialAngle(timeZone, night);
  const crossed = night.sun[focus];
  if (crossed.state !== 'crosses') return [];
  const rim = [crossed.sets[0], crossed.rises.at(-1)].map((at) => (at && {
    angle: angle(shownMinute(at)), words: clockText(timeZone, shownMinute(at)).replace(/ [AP]M$/, ''),
  }));
  const [dusk, dawn] = rim;
  if (dusk && dawn) {
    // Which way round dawn lies of dusk: on a very short day it is just behind, not ahead.
    const way = ((dawn.angle - dusk.angle + 540) % 360) - 180 < 0 ? -1 : 1;
    for (let step = 0; step < 90 && collide(dusk, dawn); step++) {
      dusk.angle -= way;
      dawn.angle += way;
    }
  }
  return rim.filter((label) => label !== undefined);
}

/** How wide the moonlight arc is, in the 350 box: 6.3 keeps a thin moon 5 px wide on a narrow phone. */
export const moonWidth = (illuminated: number): number => 6.3 + 8 * illuminated;

export function dial(
  timeZone: string, night: Night, sun: { isUp: boolean; until: Date | null }, now: number, zone: Zone,
  focus: Level,
): string {
  const angle = dialAngle(timeZone, night);
  const ring = (arc: Arc, look: string, width = 28) => stroke(175, 124, width, arc, look);
  const width = moonWidth(night.phase.illuminated);
  const left = daylightLeft(timeZone, night, sun, now);
  const moons = moonArcs(timeZone, night, now);
  const parts = ringLayers(timeZone, night).map((layer) => ring(layer, `ring-${layer.shade}`));
  if (left) parts.push(ring(grown(left, 0.45), 'ring-left-edge', 30), ring(left, 'ring-left'));

  parts.push('<circle class="guide" cx="175" cy="175" r="97" fill="none" stroke-width="1"/>');
  for (const moon of moons) {
    if (moon.passed) parts.push(stroke(175, 97, width, moon, 'moon-passed'));
    else {
      parts.push(
        stroke(175, 97, width + 3, grown(moon, 0.9), 'moon-edge'),
        stroke(175, 97, width, moon, 'moon'),
      );
    }
  }

  for (let hour = 0; hour < 24; hour++) {
    const [x1, y1] = point(141, hour * 15);
    const [x2, y2] = point(hour % 6 ? 144 : 148, hour * 15);
    parts.push(`<path class="tick" d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke-width="${hour % 6 ? 1.2 : 2}"/>`);
  }

  const [x1, y1] = point(86, angle(now));
  const [x2, y2] = point(138, angle(now)); // its round end reaches 140, the ring's edge
  const hand = `d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}"`;
  parts.push(`<path class="hand-edge" ${hand} stroke-width="9"/>`);
  parts.push(`<path class="hand" ${hand} stroke-width="4" stroke-linecap="round"/>`);

  const rim = rimTimes(timeZone, night, focus);
  const near = (target: number) => rim.some((r) => Math.abs(((r.angle - target + 540) % 360) - 180) <= 20);
  if (!near(180)) parts.push(text(153, 180, 'noon', 'hour-label'));
  if (!near(0)) parts.push(text(155, 0, 'midnight', 'hour-label'));
  for (const { angle: where, words } of rim) parts.push(text(RIM_RADIUS, where, words, 'rim-label'));

  const times = (at: Date) => timeText(at, timeZone, zone);
  const crossed = night.sun[focus];
  const dusk = crossed.state === 'crosses' ? crossed.sets[0] : undefined;
  const dawn = crossed.state === 'crosses' ? crossed.rises.at(-1) : undefined;
  const level = levelNames(focus);
  const [noDusk, noDawn] = missingNames(focus);
  const names = [
    dusk ? `${level.dusk} ${times(dusk)}` : `No ${noDusk}`,
    dawn ? `${level.dawn.toLowerCase()} ${times(dawn)}` : `no ${noDawn}`,
    night.moonlit.length
      ? `moonlight ${night.moonlit.map((i) => `${times(i.start)} to ${times(i.end)}`).join(' and ')}`
      : 'no moonlight',
  ];
  return `<svg role="img" aria-label="24-hour dial. ${names.join(', ')}." viewBox="0 0 350 350">${parts.join('')}</svg>`;
}

/** A day's ring and the moonlight of the night that follows, small. The number goes on top. */
export function smallDial(timeZone: string, { daytime, night }: SkyDay): string {
  const angle = dialAngle(timeZone, night);
  const parts = ringLayers(timeZone, daytime).map((layer) => {
    const shade = layer.shade === 'day' ? 'left' : layer.shade === 'dark' ? 'dark' : 'nautical';
    return stroke(23, 20, 4, layer, `ring-${shade}`);
  });
  for (const { start, end } of night.moonArc) {
    const arc = arcOf(angle, start.getTime(), end.getTime());
    parts.push(stroke(23, 14.5, 2 + 3 * night.phase.illuminated, arc, 'moon-small'));
  }
  return `<svg aria-hidden="true" viewBox="0 0 46 46">${parts.join('')}</svg>`;
}

/** The moon's disk, lit on the right when waxing as seen from the northern hemisphere. */
export function moonDisk(night: Night, latitude: number): string {
  const { name, illuminated } = night.phase;
  const waxing = name === 'new' || name === 'firstQuarter' || name.startsWith('waxing');
  const litRight = waxing === latitude >= 0 ? 1 : 0;
  const bulge = (Math.abs(1 - 2 * illuminated) * 17).toFixed(2);
  const back = illuminated > 0.5 ? litRight : 1 - litRight;
  const lit = `M20 3A17 17 0 0 ${litRight} 20 37A${bulge} 17 0 0 ${back} 20 3Z`;
  return `<svg class="disk" aria-hidden="true" viewBox="0 0 40 40"><circle class="disk-shadow" cx="20" cy="20" r="18"/>`
    + `<path class="disk-lit" d="${lit}"/></svg>`;
}
