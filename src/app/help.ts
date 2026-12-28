// Help: how to read what Today and the planner show, and what their times leave out. The one home of
// words that explain, so the screens themselves carry only figures.

import { bar, button, section } from './controls';
import { chevron } from './icons';

const SECTIONS: [title: string, ...paragraphs: string[]][] = [
  ['Reading the dial',
    'One turn is 24 hours, with noon at the top and midnight at the bottom.',
    'Outer ring: day, twilight and night. On Today the hand is now, and the bright yellow part is the daylight left.',
    'Inner arc: the moon, from last light or moonrise to moonset, thicker when fuller. Moonlight figures stop at first light.'],
  ['A day in the planner',
    'Morning and evening are both on the date you choose. Daylight is the time between them, for sunrise to sunset and for each stage of twilight.',
    'The moon is for the night that begins that evening.'],
  ['What the times assume',
    'A flat, sea-level horizon. Peaks and canyon walls hide the sun sooner. Cloud and trees are not counted.'],
];

/** `back` is the screen Help was opened from. */
export function helpScreen(back: string): string {
  return `<div class="screen page">
<h1 tabindex="-1">Help</h1>
${SECTIONS.map(([title, ...paragraphs]) => section(title, paragraphs.map((words) => `<p>${words}</p>`).join(''))).join('\n')}
${bar([button({ action: 'back', kind: 'filled', icon: chevron(-1), label: back })])}
</div>`;
}
