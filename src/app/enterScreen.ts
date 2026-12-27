// Enter coordinates: the form, and what editing and submitting it writes under its fields. It reads
// the text through coordinates.ts and keeps nothing: main.ts saves the place.

import { isEntered, type Entered, type Spot } from '../location';
import { bar, button, field, note } from './controls';
import { readCoordinates, readPlace } from './coordinates';
import { degreesText, offsetText } from './words';

const COMMON = [
  ['Eastern', 'America/New_York'], ['Central', 'America/Chicago'], ['Mountain', 'America/Denver'],
  ['Arizona', 'America/Phoenix'], ['Pacific', 'America/Los_Angeles'], ['Alaska', 'America/Anchorage'],
  ['Hawaii', 'Pacific/Honolulu'],
] as const;

const spaced = (zone: string) => zone.replaceAll('_', ' ');

/** The phone's own zone, the usual ones, then all of them, each with its offset now. */
export function zoneChoices(now: number, phoneZone: string): { zone: string; label: string }[] {
  const named: [string, string][] = [
    [`This phone: ${spaced(phoneZone.split('/').at(-1)!)}`, phoneZone],
    ...COMMON.map(([name, zone]): [string, string] => [name, zone]),
    ...Intl.supportedValuesOf('timeZone').map((zone): [string, string] => [spaced(zone), zone]),
  ];
  return named.map(([name, zone]) => ({ zone, label: `${name}, ${offsetText(zone, now)}` }));
}

/** To more places than any source gives, so only the arithmetic's noise is lost. */
const plain = (degrees: number) => String(Number(degrees.toFixed(10)));

/** What reading the text says under its field. */
function readsAs(text: string): string {
  const read = readCoordinates(text);
  return 'error' in read ? '' : `Reads as ${degreesText(read.latitude, read.longitude)}`;
}

/** Empty, unless the place on screen was typed in: then it can be corrected. */
export function enterScreen(spot: Spot | null, now: number, phoneZone: string): string {
  const entered = spot && isEntered(spot) ? spot : null;
  const choices = zoneChoices(now, phoneZone);
  const chosen = entered ? choices.findIndex(({ zone }) => zone === entered.timeZone) : -1;
  const options = choices.map(({ zone, label }, i) =>
    `<option value="${zone}"${i === chosen ? ' selected' : ''}>${label}</option>`);
  // A kept zone the list lacks, such as an old name, is still offered as itself.
  if (entered && chosen < 0) {
    options.unshift(`<option value="${entered.timeZone}" selected>${spaced(entered.timeZone)}, ${offsetText(entered.timeZone, now)}</option>`);
  }
  const value = entered ? `${plain(entered.latitude)}, ${plain(entered.longitude)}` : '';
  return `<form class="screen enter" novalidate>
<h1 tabindex="-1">Enter coordinates</h1>
${field({
    name: 'coordinates', label: 'Latitude, longitude', hint: readsAs(value),
    control: (a) => `<input type="text" ${a} value="${value}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">`,
  })}
${field({
    name: 'zone', label: 'Time zone there',
    control: (a) => `<select ${a}><option value="" disabled${entered ? '' : ' selected'}>Choose…</option>${options.join('')}</select>`,
  })}
${bar([button({ action: 'submit', kind: 'filled', label: 'Show this place' }), button({ action: 'today', label: 'Cancel' })])}
</form>`;
}

const value = (form: HTMLFormElement, name: string) =>
  form.querySelector<HTMLInputElement | HTMLSelectElement>(`#${name}`)!.value;

/** Whether two texts name different places; false while either can't be read. */
export function elsewhere(prefilled: string, typed: string): boolean | null {
  const [a, b] = [readCoordinates(prefilled), readCoordinates(typed)];
  if ('error' in a || 'error' in b) return null;
  return plain(a.latitude) !== plain(b.latitude) || plain(a.longitude) !== plain(b.longitude);
}

/**
 * The zone once the coordinates are edited. A prefilled zone belongs to the prefilled place: moving
 * away unchooses it, and coming back restores it unless another has been picked since.
 */
export function zoneAfterEdit(wasElsewhere: boolean, isElsewhere: boolean, zone: string, prefilled: string): string {
  if (!wasElsewhere && isElsewhere) return '';
  if (wasElsewhere && !isElsewhere && !zone) return prefilled;
  return zone;
}

export function coordinatesEdited(form: HTMLFormElement): void {
  const input = form.querySelector<HTMLInputElement>('#coordinates')!;
  const list = form.querySelector<HTMLSelectElement>('#zone')!;
  note(form, 'coordinates', 'hint', readsAs(input.value));
  note(form, 'coordinates', 'error', '');
  // With a zone chosen, its message can only be a misfit, and the mistake may be in this field.
  if (list.value) note(form, 'zone', 'error', '');
  const is = elsewhere(input.defaultValue, input.value);
  if (is === null) return; // half-typed text says nothing about where
  const prefilled = [...list.options].find((option) => option.defaultSelected)?.value ?? '';
  list.value = zoneAfterEdit(form.dataset.elsewhere === 'true', is, list.value, prefilled);
  form.dataset.elsewhere = String(is);
}

export const zoneEdited = (form: HTMLFormElement): void => note(form, 'zone', 'error', '');

/** The place to show, or null with each wrong field saying why and the first of them focused. */
export function submitPlace(form: HTMLFormElement, now: number): Entered | null {
  const read = readPlace(value(form, 'coordinates'), value(form, 'zone'), now);
  if ('place' in read) return { ...read.place, enteredByHand: true };
  note(form, 'coordinates', 'error', read.coordinatesError);
  note(form, 'zone', 'error', read.zoneError);
  if (read.coordinatesError) note(form, 'coordinates', 'hint', '');
  form.querySelector<HTMLElement>(read.coordinatesError ? '#coordinates' : '#zone')!.focus();
  return null;
}
