// Settings: when to ask GPS, the hand, the dial's focus, the appearance, and whether the app is ready for no signal.

import { MODES, type Mode } from './appearance';
import { bar, button, choiceGroup, section, toggle } from './controls';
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
  return `<div class="screen page">
<h1 tabindex="-1">Settings</h1>
${section('Location', toggle({
    name: 'findOnOpen', label: 'Find me when the app opens', about: 'When off, only tapping Update GPS does',
    on: preferences.findOnOpen === 'on',
  }))}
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
${section('Offline', `<p data-part="offline">${offlineText(offlineReady)}</p>`)}
${section('About', `<p>Version ${version}</p>`)}
${bar([button({ action: 'today', kind: 'filled', icon: chevron(-1), label: 'Today' })])}
</div>`;
}
