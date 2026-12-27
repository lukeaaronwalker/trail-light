// Settings: the appearance, whether the app is ready for no signal, and what the times assume.

import { MODES, type Mode } from './appearance';
import { chevron } from './icons';

const LABELS: Record<Mode, [string, string]> = {
  dark: ['Dark', ''],
  light: ['Light', ''],
  system: ['System', 'Follows the iPhone'],
  timeOfDay: ['Time of day', 'Light while the sun is up, dark after sunset'],
};

export const offlineText = (ready: boolean): string => ready
  ? 'Ready to use offline'
  : 'Not saved for offline yet. Keep Trail Light open while you have a signal.';

export function settingsScreen(mode: Mode, offlineReady: boolean, version: string): string {
  const choices = MODES.map((value) => {
    const [name, about] = LABELS[value];
    const described = about ? ` aria-describedby="about-${value}"` : '';
    return `<label><input type="radio" name="appearance" value="${value}" aria-labelledby="name-${value}"${described}${value === mode ? ' checked' : ''}>`
      + `<span><span id="name-${value}">${name}</span>${about ? `<small id="about-${value}">${about}</small>` : ''}</span></label>`;
  });
  return `<div class="screen settings">
<header><button type="button" class="back" data-action="today">${chevron(-1)}Today</button><h1 tabindex="-1">Settings</h1></header>
<fieldset><legend>Appearance</legend>${choices.join('')}</fieldset>
<section><h2>Offline</h2><p data-part="offline">${offlineText(offlineReady)}</p></section>
<section><h2>About</h2><p>Times assume a flat, sea-level horizon. Peaks and canyon walls hide the sun sooner. Cloud and trees are not counted.</p>
<p class="version">Version ${version}</p></section>
</div>`;
}
