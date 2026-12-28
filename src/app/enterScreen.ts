// Enter coordinates: the form, and what editing and submitting it writes under its fields. It reads
// the text through coordinates.ts and keeps nothing: main.ts saves the place.

import { offsetHours } from '../civilTime';
import { isEntered, type Spot } from '../location';
import { bar, button, field, note } from './controls';
import { readCoordinates, readPlace, zoneMisfit } from './coordinates';
import { degreesText, offsetText } from './words';

const COMMON = [
  ['Eastern', 'America/New_York'], ['Central', 'America/Chicago'], ['Mountain', 'America/Denver'],
  ['Arizona', 'America/Phoenix'], ['Pacific', 'America/Los_Angeles'], ['Alaska', 'America/Anchorage'],
  ['Hawaii', 'Pacific/Honolulu'],
] as const;

const spaced = (zone: string) => zone.replaceAll('_', ' ');

/** The phone's own zone, the usual ones, then all of them; the last two groups west to east. */
export function zoneChoices(now: number, phoneZone: string): { zone: string; label: string }[] {
  const byOffset = (zones: (readonly [string, string])[]) =>
    zones.map((entry) => ({ entry, offset: offsetHours(entry[1], now) }))
      .sort((a, b) => a.offset - b.offset) // stable, so zones at one offset stay in name order
      .map(({ entry }) => entry);
  const named = [
    [`This phone: ${spaced(phoneZone.split('/').at(-1)!)}`, phoneZone] as const,
    ...byOffset([...COMMON]),
    ...byOffset(Intl.supportedValuesOf('timeZone').map((zone) => [spaced(zone), zone] as const)),
  ];
  return named.map(([name, zone]) => ({ zone, label: `${name}, ${offsetText(zone, now)}` }));
}

/** To more places than any source gives, so only the arithmetic's noise is lost. */
const plain = (degrees: number) => String(Number(degrees.toFixed(10)));

const KEEPS_PLACE = 'Leave empty to change only the time zone.';

/** What reading the text says under its field. */
function readsAs(text: string): string {
  const read = readCoordinates(text);
  return 'error' in read ? '' : `Reads as ${degreesText(read.latitude, read.longitude)}`;
}

/**
 * Coordinates are prefilled only for a typed place, which can then be corrected. The zone is that of
 * the place on screen, or else the one kept, so that typing a new place doesn't lose it.
 */
export function enterScreen(spot: Spot | null, keptZone: string | null, now: number, phoneZone: string): string {
  const entered = spot && isEntered(spot) ? spot : null;
  const zone = spot?.timeZone ?? keptZone;
  const choices = zoneChoices(now, phoneZone);
  const chosen = choices.findIndex((choice) => choice.zone === zone);
  const options = choices.map(({ zone, label }, i) =>
    `<option value="${zone}"${i === chosen ? ' selected' : ''}>${label}</option>`);
  // A kept zone the list lacks, such as an old name, is still offered as itself.
  if (zone && chosen < 0) {
    options.unshift(`<option value="${zone}" selected>${spaced(zone)}, ${offsetText(zone, now)}</option>`);
  }
  const value = entered ? `${plain(entered.latitude)}, ${plain(entered.longitude)}` : '';
  const hint = spot && !entered ? KEEPS_PLACE : readsAs(value);
  return `<form class="screen enter" novalidate>
<h1 tabindex="-1">Enter coordinates</h1>
${field({
    name: 'coordinates', label: 'Latitude, longitude', hint,
    control: (a) => `<input type="text" ${a} value="${value}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">`,
  })}
${field({
    name: 'zone', label: 'Time zone there',
    control: (a) => `<select ${a}><option value="" disabled${zone ? '' : ' selected'}>Choose…</option>${options.join('')}</select>`,
  })}
${bar([button({ action: 'submit', kind: 'filled', label: 'Show this place' }), button({ action: 'today', label: 'Cancel' })])}
</form>`;
}

const value = (form: HTMLFormElement, name: string) =>
  form.querySelector<HTMLInputElement | HTMLSelectElement>(`#${name}`)!.value;

/**
 * The zone once the coordinates read as a place: it stays unless it can't belong there. One dropped
 * that way comes back when the coordinates fit it again and nothing else has been picked.
 */
export function zoneAfterEdit(
  longitude: number, zone: string, dropped: string, now: number,
): { zone: string; dropped: string } {
  const candidate = zone || dropped;
  if (!candidate) return { zone: '', dropped: '' };
  return zoneMisfit(longitude, candidate, now) ? { zone: '', dropped: candidate } : { zone: candidate, dropped: '' };
}

export function coordinatesEdited(form: HTMLFormElement, now: number): void {
  const input = form.querySelector<HTMLInputElement>('#coordinates')!;
  const list = form.querySelector<HTMLSelectElement>('#zone')!;
  note(form, 'coordinates', 'hint', readsAs(input.value));
  note(form, 'coordinates', 'error', '');
  // With a zone chosen, its message can only be a misfit, and the mistake may be in this field.
  if (list.value) note(form, 'zone', 'error', '');
  const read = readCoordinates(input.value);
  if ('error' in read) return; // half-typed text says nothing about where
  const next = zoneAfterEdit(read.longitude, list.value, form.dataset.dropped ?? '', now);
  list.value = next.zone;
  form.dataset.dropped = next.dropped;
}

export const zoneEdited = (form: HTMLFormElement): void => {
  delete form.dataset.dropped;
  note(form, 'zone', 'error', '');
};

/**
 * The place to show, or null with each wrong field saying why and the first of them focused. Empty
 * coordinates keep the place on screen and change only its zone, which `moved` then says.
 */
export function submitPlace(form: HTMLFormElement, current: Spot | null, now: number): { spot: Spot; moved: boolean } | null {
  const typed = value(form, 'coordinates');
  const zone = value(form, 'zone');
  const keep = current && !typed.trim() ? current : null;
  const read = readPlace(keep ? `${keep.latitude}, ${keep.longitude}` : typed, zone, now);
  if ('place' in read) {
    return keep
      ? { spot: { ...keep, timeZone: zone }, moved: false }
      : { spot: { ...read.place, enteredByHand: true }, moved: true };
  }
  note(form, 'coordinates', 'error', read.coordinatesError);
  note(form, 'zone', 'error', read.zoneError);
  if (read.coordinatesError) note(form, 'coordinates', 'hint', '');
  form.querySelector<HTMLElement>(read.coordinatesError ? '#coordinates' : '#zone')!.focus();
  return null;
}
