// What stands in for Today until there is a place.

import type { FixFailure } from '../location';
import { bar, button, settingsButton } from './controls';
import { target } from './icons';

export type LocationState = 'first' | 'finding' | FixFailure;

export function locationScreen(state: LocationState, standalone: boolean): string {
  const heading = {
    first: 'Where are you?', finding: 'Finding you…', denied: 'Location is off for Trail Light',
    unavailable: 'No GPS fix yet', timeout: 'No GPS fix yet',
  }[state];
  const sky = 'Go where you can see open sky, then try again.';
  const body = {
    first: 'Trail Light works out sun and moon times from your location. It stays on this phone.',
    finding: 'This can take 30 seconds.',
    denied: "Open the iPhone's Settings, then Privacy & Security, then Location Services, and turn it on. In the list there, allow Trail Light or, if it isn't listed, Safari Websites. Then try again.",
    unavailable: sky,
    timeout: sky,
  }[state];
  const label = state === 'first' || state === 'finding' ? 'Use my location' : 'Try again';
  const note = standalone ? '' : '<p class="home-note">To use it without signal: tap Share, then Add to Home Screen, and open it once from there while you are still online.</p>';
  return `<div class="screen locate">
<div class="ornament" aria-hidden="true"></div>
<div class="ask"><h1 tabindex="-1">${heading}</h1><p>${body}</p>
${button({ action: 'locate', kind: 'filled', look: 'wide', icon: target, label, disabled: state === 'finding' })}</div>
${note}
${bar([button({ action: 'enter', label: 'Enter coordinates' }), settingsButton])}
</div>`;
}
