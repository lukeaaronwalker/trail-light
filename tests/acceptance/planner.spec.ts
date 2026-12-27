// Story 002, AC-17 to AC-19: choosing a night, any month, and the extremes.
import {
  AC1, arrow, backToToday, chooseInPicker, day, expect, holds, kotzebue, lacks, longyearbyen, openPlanner, row,
  screenText, setGps, shows, test, utqiagvik, visible, fixAt, yosemite,
} from './app';
import type { Locator, Page } from '@playwright/test';

test.describe.configure({ mode: 'parallel' });

/** How a day is marked, leaving out its date and its own little ring. */
const mark = (button: Locator) => button.evaluate((el) => {
  const look = (e: Element) => {
    const s = getComputedStyle(e);
    return [s.backgroundColor, s.borderColor, s.borderWidth, s.outlineStyle, s.boxShadow, s.color, s.fontWeight, s.textDecorationLine,
      getComputedStyle(e, '::before').content, getComputedStyle(e, '::after').content].join('|');
  };
  const attributes = [el, el.parentElement!].map((e) => ['aria-current', 'aria-pressed', 'aria-selected']
    .map((a) => `${a}=${e.getAttribute(a)}`).join(' '));
  return [...attributes, look(el), ...[...el.querySelectorAll('*')].filter((e) => !e.closest('svg')).map(look)].join(' / ');
});

test('AC-17: the planner opens on today, chosen and marked, with its night below', async ({ open }) => { // AC-17
  const page = await open({ at: AC1 });
  await openPlanner(page);
  await shows(page, 'October 2026', 'Night of Tue, Oct 20', 'MST, UTC−7', 'Moonlight 7h 41m, 74% lit',
    'Moonless dark 4h 22m', 'Daylight 11h 6m');
  await row(page, '5:46 PM 6:41 AM', '6:12 PM 6:15 AM', '6:42 PM 5:45 AM', '7:11 PM 5:15 AM');
  await lacks(page, /\bin \d+[hm]/);
  await expect(day(page, 'Oct 20')).toHaveAccessibleName(/^Tue, Oct 20\. 7h (39|4[0-3])m of moonlight, (7[2-6])% lit/);
  const chosenToday = await mark(day(page, 'Oct 20'));
  const plain = await mark(day(page, 'Oct 19'));
  expect(chosenToday, 'the 20th looks or is announced differently from the 19th').not.toBe(plain);

  await day(page, 'Oct 25').click();
  await shows(page, 'Night of Sun, Oct 25', '100% lit');
  const today = await mark(day(page, 'Oct 20'));
  const chosen = await mark(day(page, 'Oct 25'));
  expect(chosen, 'the chosen day is marked').not.toBe(await mark(day(page, 'Oct 19')));
  expect(today, 'today stays marked').not.toBe(await mark(day(page, 'Oct 19')));
  expect(today, 'today and the chosen day are told apart').not.toBe(chosen);
});

test('AC-18: the arrows move a month and keep the day, or take the last one', async ({ open }) => { // AC-18
  const page = await open({ at: '2027-01-31T12:00:00-07:00' });
  await openPlanner(page);
  await shows(page, 'January 2027', 'Night of Sun, Jan 31');
  await arrow(page, 'next').click();
  await shows(page, 'February 2027', 'Night of Sun, Feb 28');
  await arrow(page, 'next').click();
  await shows(page, 'March 2027', 'Night of Sun, Mar 28');
  await arrow(page, 'previous').click();
  await shows(page, 'Night of Sun, Feb 28');
  await backToToday(page).click();
  await shows(page, 'Daylight left', 'Pick a date');
});

test("AC-18: the month title opens the phone's date picker", async ({ open }) => { // AC-18
  const page = await open({ at: AC1 });
  await page.evaluate(() => {
    const w = window as any;
    w.__opened = false;
    HTMLInputElement.prototype.showPicker = function () { if (this.type === 'date') w.__opened = true; };
    document.addEventListener('click', (e) => {
      if (e.target instanceof HTMLInputElement && e.target.type === 'date') w.__opened = true;
    }, true);
  });
  await openPlanner(page);
  const title = (await page.getByText('October 2026', { exact: true }).first().boundingBox())!;
  await page.mouse.click(title.x + title.width / 2, title.y + title.height / 2);
  expect(await page.evaluate(() => (window as any).__opened), 'tap on the title reaches the picker').toBe(true);
  await chooseInPicker(page, '2027-09-11');
  await shows(page, 'September 2027', 'Night of Sat, Sep 11');
});

test('AC-18: the range ends at January 1951 and December 2099', async ({ open }) => { // AC-18
  const page = await open({ at: AC1 });
  await openPlanner(page);
  await chooseInPicker(page, '1951-01-15');
  await shows(page, 'January 1951', 'Jan 15');
  await expect(arrow(page, 'previous')).toBeDisabled();
  await expect(arrow(page, 'next')).toBeEnabled();
  await chooseInPicker(page, '1950-12-31');
  await shows(page, 'January 1951', 'Jan 15');
  await chooseInPicker(page, '2099-12-15');
  await shows(page, 'December 2099', 'Dec 15');
  await expect(arrow(page, 'next')).toBeDisabled();
  await expect(arrow(page, 'previous')).toBeEnabled();
  await chooseInPicker(page, '2100-01-01');
  await shows(page, 'December 2099', 'Dec 15');
});

/** Minutes after a label such as "Moonlight". */
async function length(page: Page, label: string): Promise<number> {
  const text = await screenText(page);
  const m = new RegExp(`${label} (\\d+)h (\\d+)m|${label} (\\d+)m|${label} (none)`).exec(text);
  expect(m, `${label} in: ${text}`).not.toBeNull();
  return m![4] ? 0 : Number(m![1] ?? 0) * 60 + Number(m![2] ?? m![3]);
}

test('AC-19: Utqiagvik in June: no events, no dark, a full day of light', async ({ open }) => { // AC-19
  const page = await open({ spot: utqiagvik, at: '2026-06-21T12:00:00-08:00' });
  await openPlanner(page);
  await shows(page, 'Night of Sun, Jun 21', 'Sun stays up', 'Light all night', 'Horizon stays visible',
    'Never fully dark', 'Moonless dark none', 'Daylight 24h 0m');
  expect(await screenText(page)).toMatch(/Moonlight none, \d+% lit/);
});

test('AC-19: the last sunset in Utqiagvik has no sunrise', async ({ open }) => { // AC-19
  const page = await open({ spot: utqiagvik, at: '2026-11-18T12:00:00-09:00' });
  await openPlanner(page);
  await shows(page, 'Night of Wed, Nov 18');
  await row(page, 'Sunset / sunrise 1:41 PM none');
});

test('AC-19: polar night in Longyearbyen', async ({ open }) => { // AC-19
  const page = await open({ spot: longyearbyen, at: '2026-12-21T12:00:00+01:00' });
  await openPlanner(page);
  await shows(page, 'Night of Mon, Dec 21', 'Sun stays down', 'No first light', 'Daylight none');
  const sum = (await length(page, 'Moonlight')) + (await length(page, 'Moonless dark'));
  expect(Math.abs(sum - 24 * 60), `moonlight + moonless dark = ${sum} min`).toBeLessThanOrEqual(2);
  const text = await screenText(page);
  const after = text.slice(text.indexOf('No first light'));
  expect(after.match(/\d{1,2}:\d{2} [AP]M/g)?.length, `nautical and astronomical times in: ${after}`).toBeGreaterThanOrEqual(4);
});

test('AC-19: Kotzebue in March', async ({ open }) => { // AC-19
  const page = await open({ spot: kotzebue, at: '2026-03-21T12:00:00-08:00' });
  await openPlanner(page);
  await shows(page, 'Night of Sat, Mar 21', 'Moonlight 7h 6m, 15% lit', 'Moonless dark 2h 37m');
  await row(page, '10:05 PM 7:48 AM');
});

test('a new fix in the planner recalculates for the new place and keeps the chosen date', async ({ open }) => {
  const page = await open({ at: AC1 });
  await openPlanner(page);
  await day(page, 'Oct 31').click();
  await setGps(page, fixAt(yosemite));
  await page.clock.setSystemTime(new Date('2026-10-20T17:30:00-07:00'));
  await visible(page, true);
  await page.clock.runFor(900);
  await expect.poll(async () => holds(await screenText(page), '11:20 PM') || holds(await screenText(page), '6:01 PM')).toBe(true);
  await shows(page, 'Night of Sat, Oct 31');
});
