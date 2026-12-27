// The table of sun times, shared by Today, which reads from an evening to the next morning, and the
// planner, which reads from a date's morning to its evening; and the one home of what each of the four
// levels is called, wherever it is named.

import { above, type Crossings, type Level, type Night, type SkyDay, type SkyWindow } from '../sky';
import { lengthText, shownMinute, totalMs } from './words';

export interface Cell { time: string; note?: string }

export const LEVELS = [
  {
    level: 'horizon', dot: 'left', overnight: 'Sunset / sunrise', daytime: 'Sunrise / sunset', sub: '', dawn: 'Sunrise',
    dusk: 'Sunset', above: 'Sun is up', below: 'Sun is down', choice: 'Sunset and sunrise', term: '',
    staysAbove: 'Sun stays up', staysBelow: 'Sun stays down',
  },
  {
    level: 'civil', dot: 'civil', overnight: 'Last / first light', daytime: 'First / last light', sub: 'civil', dawn: 'First light',
    dusk: 'Last light', above: 'Still light', below: 'Light is gone', choice: 'Last and first light', term: 'Civil dusk and dawn',
    staysAbove: 'Light all night', staysBelow: 'No first light',
  },
  {
    level: 'nautical', dot: 'nautical', overnight: 'Horizon gone / back', daytime: 'Horizon back / gone', sub: 'nautical', dawn: 'Horizon back',
    dusk: 'Horizon gone', above: 'Horizon visible', below: 'Horizon gone', choice: 'Horizon gone and back', term: 'Nautical dusk and dawn',
    staysAbove: 'Horizon stays visible', staysBelow: 'Horizon stays gone',
  },
  {
    level: 'astronomical', dot: 'astro', overnight: 'Full dark starts / ends', daytime: 'Full dark ends / starts', sub: 'astronomical', dawn: 'Full dark ends',
    dusk: 'Full dark', above: 'Not fully dark', below: 'Fully dark', choice: 'Full dark', term: 'Astronomical dusk and dawn',
    staysAbove: 'Never fully dark', staysBelow: 'Fully dark throughout',
  },
] as const;

export const levelNames = (level: Level) => LEVELS.find((row) => row.level === level)!;

/** What is said to be missing where a level isn't crossed: a twilight's events have no short names. */
export const missingNames = (level: Level): [string, string] =>
  (level === 'horizon' ? ['sunset', 'sunrise'] : ['dusk', 'dawn']);

/** Keeps '5:46 PM' and '11h 6m' whole where a narrow column wraps, so only a zone or weekday drops below. */
const unbroken = (text: string) => text.replace(/ (?=[AP]M|\d+m)/g, '\u00a0');

const cellHtml = ({ time, note }: Cell) => `<td><b>${unbroken(time)}</b>${note ? `<small>${note}</small>` : ''}</td>`;

type Crossed = Extract<Crossings, { state: 'crosses' }>;

function sunTable({ sun }: SkyWindow, { order, columns, total }: {
  order: 'overnight' | 'daytime';
  /** Each column's heading, and its cell for a level that is crossed. */
  columns: [heading: string, cell: (crossed: Crossed) => Cell][];
  /** A last column, which every level has. */
  total?: [heading: string, text: (crossed: Crossings) => string];
}): string {
  const body = LEVELS.map((row) => {
    const crossed = sun[row.level];
    const times = crossed.state === 'crosses'
      ? columns.map(([, cell]) => cellHtml(cell(crossed))).join('')
      : `<td colspan="${columns.length}"><b>${row[crossed.state]}</b></td>`;
    const sub = row.sub && ` <small>${row.sub}</small>`;
    return `<tr><th scope="row"><i class="dot ${row.dot}"></i><span>${row[order]}${sub}</span></th>${times}`
      + `${total ? cellHtml({ time: total[1](crossed) }) : ''}</tr>`;
  });
  const headings = [...columns, ...(total ? [total] : [])].map(([heading]) => `<th scope="col">${heading}</th>`);
  return `<table class="${order}"><thead><tr><td></td>${headings.join('')}</tr></thead><tbody>${body.join('')}</tbody></table>`;
}

const either = (at: Date | undefined, cell: (at: Date) => Cell): Cell => (at ? cell(at) : { time: 'none' });

/** An evening and the next morning. `cell` words one time, which belongs to the evening's date or the morning's. */
export function overnightTable(
  night: Night, headings: [string, string], dates: [string, string], cell: (at: Date, date: string) => Cell,
): string {
  return sunTable(night, {
    order: 'overnight',
    columns: [
      [headings[0], ({ sets }) => either(sets[0], (at) => cell(at, dates[0]))],
      [headings[1], ({ rises }) => either(rises.at(-1), (at) => cell(at, dates[1]))],
    ],
  });
}

/** A date's own morning and evening, and how long the light between them lasts. */
export function daytimeTable({ daytime, night }: Pick<SkyDay, 'daytime' | 'night'>, time: (at: Date) => string): string {
  // Told apart by solar noon: near the poles a sunset just after the midnight before is no evening of this date.
  const noon = night.start;
  const morning = ({ rises }: Crossed) => rises.filter((at) => at < noon).at(-1);
  const evening = ({ sets }: Crossed) => sets.find((at) => at >= noon);
  const cell = (at: Date) => ({ time: time(at) });
  return sunTable(daytime, {
    order: 'daytime',
    columns: [
      ['Morning', (crossed) => either(morning(crossed), cell)],
      ['Evening', (crossed) => either(evening(crossed), cell)],
    ],
    total: ['Daylight', (crossed) => {
      const [from, to] = crossed.state === 'crosses' ? [morning(crossed), evening(crossed)] : [];
      // Between the minutes shown, so the three figures of a row agree.
      return lengthText(from && to ? shownMinute(to) - shownMinute(from) : totalMs(above(crossed, daytime)));
    }],
  });
}
