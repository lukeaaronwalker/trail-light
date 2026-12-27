// The evening-and-morning table of sun times, shared by Today and the planner, and the one home of
// what each of the four levels is called, wherever it is named.

import type { Level, Night } from '../sky';

export interface Cell { time: string; note?: string }

export const LEVELS = [
  {
    level: 'horizon', dot: 'left', name: 'Sunset / sunrise', sub: '', dawn: 'Sunrise',
    dusk: 'Sunset', above: 'Sun is up', below: 'Sun is down', choice: 'Sunset and sunrise', term: '',
    staysAbove: 'Sun stays up', staysBelow: 'Sun stays down',
  },
  {
    level: 'civil', dot: 'civil', name: 'Last / first light', sub: 'civil', dawn: 'First light',
    dusk: 'Last light', above: 'Still light', below: 'Light is gone', choice: 'Last and first light', term: 'Civil dusk and dawn',
    staysAbove: 'Light all night', staysBelow: 'No first light',
  },
  {
    level: 'nautical', dot: 'nautical', name: 'Horizon gone / back', sub: 'nautical', dawn: 'Horizon back',
    dusk: 'Horizon gone', above: 'Horizon visible', below: 'Horizon gone', choice: 'Horizon gone and back', term: 'Nautical dusk and dawn',
    staysAbove: 'Horizon stays visible', staysBelow: 'Horizon stays gone',
  },
  {
    level: 'astronomical', dot: 'astro', name: 'Full dark starts / ends', sub: 'astronomical', dawn: 'Full dark ends',
    dusk: 'Full dark', above: 'Not fully dark', below: 'Fully dark', choice: 'Full dark', term: 'Astronomical dusk and dawn',
    staysAbove: 'Never fully dark', staysBelow: 'Fully dark throughout',
  },
] as const;

export const levelNames = (level: Level) => LEVELS.find((row) => row.level === level)!;

/** What is said to be missing where a level isn't crossed: a twilight's events have no short names. */
export const missingNames = (level: Level): [string, string] =>
  (level === 'horizon' ? ['sunset', 'sunrise'] : ['dusk', 'dawn']);

const cellHtml = ({ time, note }: Cell) => `<td><b>${time}</b>${note ? `<small>${note}</small>` : ''}</td>`;

/** `cell` words one time, which belongs to the evening's date or the morning's. */
export function sunTable(
  night: Night, headings: [string, string], dates: [string, string], cell: (at: Date, date: string) => Cell,
): string {
  const either = (at: Date | undefined, date: string) => cellHtml(at ? cell(at, date) : { time: 'none' });
  const body = LEVELS.map((row) => {
    const crossed = night.sun[row.level];
    const times = crossed.state === 'crosses'
      ? either(crossed.sets[0], dates[0]) + either(crossed.rises.at(-1), dates[1])
      : `<td colspan="2"><b>${row[crossed.state]}</b></td>`;
    const sub = row.sub && ` <small>${row.sub}</small>`;
    return `<tr><th scope="row"><i class="dot ${row.dot}"></i><span>${row.name}${sub}</span></th>${times}</tr>`;
  });
  return `<table><thead><tr><td></td><th scope="col">${headings[0]}</th><th scope="col">${headings[1]}</th></tr></thead>`
    + `<tbody>${body.join('')}</tbody></table>`;
}
