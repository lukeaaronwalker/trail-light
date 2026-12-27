// The blocks that Today and the planner are both composed from, besides the dial and the sun table:
// the header, the facts about a place, and the moon's row. What differs between the two is passed in.

import { isEntered, type Spot } from '../location';
import type { Night } from '../sky';
import { button } from './controls';
import { moonDisk } from './dial';
import { question } from './icons';
import { ageText, moonUpText, phaseText, type Zone } from './words';

export const OUT_OF_RANGE = "Can't work out the sky for this date. Check the phone's clock.";

/** What a screen is about, with the way to Help beside it. */
export const header = (content: string): string =>
  `<header>${content}${button({ action: 'help', kind: 'icon', icon: question, name: 'Help' })}</header>`;

interface Fact { html: string; look?: string }

/** Facts that a narrow line may part, though none is parted within unless it is too long alone. */
export const factsHtml = (facts: Fact[]): string => facts.map(({ html, look }, i) => {
  const body = look ? `<span class="${look}">${html}</span>` : html;
  // The separator stays with the fact before it, so no line starts with one.
  return `<span class="fact">${body}${i < facts.length - 1 ? ' ·' : ''}</span>`;
}).join(' ');

/** The zone, where there is one to name, and how old the fix is or that there was none. */
export function fixFacts(spot: Spot, now: number, zone: Zone | null): Fact[] {
  const age = isEntered(spot) ? { text: 'Entered by hand', old: true } : ageText(spot.fixedAt, now);
  return [
    ...(zone ? [{ html: `<strong>${zone.label}</strong>` }] : []),
    { html: age.text, look: age.old ? 'old' : '' },
  ];
}

/**
 * A night's moon. `when` names the night in a sentence: 'tonight', 'Tue night'. `date` is the one the
 * screen is about, if it names one; a time on another then says its weekday.
 */
export function moonRow(
  { night, spot, zone, heading, when, date, more = [] }:
  { night: Night; spot: Spot; zone: Zone; heading: string; when: string; date?: string; more?: string[] },
): string {
  const lines = [phaseText(night), moonUpText(night, spot.timeZone, zone, when, date), ...more];
  return `<div class="moon-row">${moonDisk(night, spot.latitude)}<div><h2>${heading}</h2>`
    + `${lines.map((line) => `<p>${line}</p>`).join('')}</div></div>`;
}
