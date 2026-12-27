// The evening-and-morning table of sun times, shared by Today and the planner, and the one home of
// what each of the four levels is called.

import type { Night } from '../sky';

export interface Cell { time: string; note?: string }

export const LEVELS = [
  {
    level: 'horizon', dot: 'left', name: 'Sunset / sunrise', sub: '', dawn: 'Sunrise',
    staysAbove: 'Sun stays up', staysBelow: 'Sun stays down',
  },
  {
    level: 'civil', dot: 'civil', name: 'Last / first light', sub: 'civil', dawn: 'First light',
    staysAbove: 'Light all night', staysBelow: 'No first light',
  },
  {
    level: 'nautical', dot: 'nautical', name: 'Horizon gone / back', sub: 'nautical', dawn: 'Horizon back',
    staysAbove: 'Horizon stays visible', staysBelow: 'Horizon stays gone',
  },
  {
    level: 'astronomical', dot: 'astro', name: 'Full dark starts / ends', sub: 'astronomical', dawn: 'Full dark ends',
    staysAbove: 'Never fully dark', staysBelow: 'Fully dark throughout',
  },
] as const;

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
