// The evening-and-morning table of sun times, shared by Today and the planner.

import type { Crossings, Night } from '../sky';

export interface Cell { time: string; note?: string }
export interface Row { name: string; sub?: string; dot: string; cells: Cell[] | string } // a string spans both

const DOTS = ['left', 'civil', 'nautical', 'astro'];

export function sunRows({ sun }: Night): { crossed: Crossings; dot: string }[] {
  return [sun.horizon, sun.civil, sun.nautical, sun.astronomical].map((crossed, i) => ({ crossed, dot: DOTS[i]! }));
}

// Per level: never goes below it, never comes above it.
const PHRASES = [
  ['Sun stays up', 'Sun stays down'],
  ['Light all night', 'No first light'],
  ['Horizon stays visible', 'Horizon stays gone'],
  ['Never fully dark', 'Fully dark throughout'],
] as const;

export const phrases = (level: number, state: 'staysAbove' | 'staysBelow'): string =>
  PHRASES[level]![state === 'staysAbove' ? 0 : 1];

const cellHtml = ({ time, note }: Cell) => `<td><b>${time}</b>${note ? `<small>${note}</small>` : ''}</td>`;

export function timesTable(headings: [string, string], rows: Row[]): string {
  const body = rows.map(({ name, sub, dot, cells }) => {
    const times = typeof cells === 'string'
      ? `<td colspan="2"><b>${cells}</b></td>`
      : cells.map(cellHtml).join('');
    return `<tr><th scope="row"><i class="dot ${dot}"></i><span>${name}${sub ? ` <small>${sub}</small>` : ''}</span></th>${times}</tr>`;
  });
  return `<table><thead><tr><td></td><th scope="col">${headings[0]}</th><th scope="col">${headings[1]}</th></tr></thead>`
    + `<tbody>${body.join('')}</tbody></table>`;
}
