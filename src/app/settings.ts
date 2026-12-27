// Settings: when to ask GPS, the hand, the dial's focus, the appearance, whether the app is ready for no signal, and what the times assume.

import { MODES, type Mode } from './appearance';
import { bar, button, choiceGroup, toggle } from './controls';
import { chevron } from './icons';
import { LEVELS } from './table';
import type { Preferences } from './preferences';

const LABELS: Record<Mode, [string, string]> = {
  dark: ['Dark', ''],
  light: ['Light', ''],
  system: ['System', 'Follows the iPhone'],
  timeOfDay: ['Time of day', 'Light while the sun is up, dark after sunset'],
};

export const offlineText = (ready: boolean): string => ready
  ? 'Ready to use offline'
  : 'Not saved for offline yet. Keep Trail Light open while you have a signal.';

export function settingsScreen(preferences: Preferences, offlineReady: boolean, version: string): string {
  return `<div class="screen settings">
<h1 tabindex="-1">Settings</h1>
<section><h2>Location</h2>${toggle({
    name: 'findOnOpen', label: 'Find me when the app opens', about: 'When off, only tapping Update GPS does',
    on: preferences.findOnOpen === 'on',
  })}</section>
${choiceGroup({
    name: 'hand', legend: 'Handedness: which thumb the buttons sit by', row: true, chosen: preferences.hand,
    choices: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }],
  })}
${choiceGroup({
    name: 'focus', legend: 'Dial focus: what the dial counts down to', chosen: preferences.focus,
    choices: LEVELS.map(({ level, choice, term }) => ({ value: level, label: choice, about: term })),
  })}
${choiceGroup({
    name: 'appearance', legend: 'Appearance', chosen: preferences.appearance,
    choices: MODES.map((value) => ({ value, label: LABELS[value][0], about: LABELS[value][1] })),
  })}
<section><h2>Offline</h2><p data-part="offline">${offlineText(offlineReady)}</p></section>
<section><h2>About</h2><p>Times assume a flat, sea-level horizon. Peaks and canyon walls hide the sun sooner. Cloud and trees are not counted.</p>
<p class="version">Version ${version}</p></section>
${bar([button({ action: 'today', kind: 'filled', icon: chevron(-1), label: 'Today' })])}
</div>`;
}
