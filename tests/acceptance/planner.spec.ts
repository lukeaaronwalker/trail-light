// Story 002, AC-17 to AC-19, as story 004 changed them: choosing a day, any month, and the extremes.
import {
  AC1, arrow, backToToday, chooseInPicker, day, expect, holds, kotzebue, lacks, longyearbyen, openPlanner, row,
  screenText, shows, test, utqiagvik, answer, fixAt, yosemite, pixels, same,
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

test('AC-17: the planner opens on today, chosen and marked, with its figures below', async ({ open }) => { // AC-17
  const page = await open({ at: AC1 });
  await openPlanner(page);
  await shows(page, 'October 2026', 'Tue, Oct 20', 'At your location, 36.100° N, 112.100° W',
    'MST, UTC−7 · GPS fix just now', '7h 41m of moonlight Tue night', 'Waxing gibbous, 74% lit',
    'Up 2:55 PM to 1:53 AM Wed', 'Dark without moon: 4h 22m');
  // 004 AC-2: story 001 AC-1's times for the date itself, not the next morning's.
  await row(page, 'Morning Evening Daylight',
    'Sunrise / sunset 6:40 AM 5:46 PM 11h 6m', 'First / last light civil 6:14 AM 6:12 PM 11h 58m',
    'Horizon back / gone nautical 5:44 AM 6:42 PM 12h 58m', 'Full dark ends / starts astronomical 5:14 AM 7:11 PM 13h 57m');
  await lacks(page, 'Wed morning', 'tonight', 'Night of');
  await lacks(page, /\bin \d+[hm]/);
  await expect(day(page, 'Oct 20')).toHaveAccessibleName(/^Tue, Oct 20\. 7h (39|4[0-3])m of moonlight, (7[2-6])% lit/);
  const chosenToday = await mark(day(page, 'Oct 20'));
  const plain = await mark(day(page, 'Oct 19'));
  expect(chosenToday, 'the 20th looks or is announced differently from the 19th').not.toBe(plain);

  await day(page, 'Oct 25').click();
  await shows(page, 'Sun, Oct 25', '100% lit');
  const today = await mark(day(page, 'Oct 20'));
  const chosen = await mark(day(page, 'Oct 25'));
  expect(chosen, 'the chosen day is marked').not.toBe(await mark(day(page, 'Oct 19')));
  expect(today, 'today stays marked').not.toBe(await mark(day(page, 'Oct 19')));
  expect(today, 'today and the chosen day are told apart').not.toBe(chosen);
});

test('AC-18: the arrows move a month and keep the day, or take the last one', async ({ open }) => { // AC-18
  const page = await open({ at: '2027-01-31T12:00:00-07:00' });
  await openPlanner(page);
  await shows(page, 'January 2027', 'Sun, Jan 31');
  await arrow(page, 'next').click();
  await shows(page, 'February 2027', 'Sun, Feb 28');
  await arrow(page, 'next').click();
  await shows(page, 'March 2027', 'Sun, Mar 28');
  await arrow(page, 'previous').click();
  await shows(page, 'Sun, Feb 28');
  await backToToday(page).click();
  await shows(page, 'Daylight left', 'Planner');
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
  await shows(page, 'September 2027', 'Sat, Sep 11');
});

test('AC-18: the month title carries a small down arrow that opens the picker too', async ({ open }) => { // AC-18
  const page = await open({ at: AC1, scale: 3 });
  await page.evaluate(() => {
    const w = window as any;
    w.__opened = false;
    HTMLInputElement.prototype.showPicker = function () { if (this.type === 'date') w.__opened = true; };
    document.addEventListener('click', (e) => {
      if (e.target instanceof HTMLInputElement && e.target.type === 'date') w.__opened = true;
    }, true);
  });
  await openPlanner(page);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // The words of the title, and what else is painted between them and the next-month arrow.
  const words = await page.getByText('October 2026', { exact: true }).first().evaluate((el) => {
    const range = document.createRange();
    const node = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()!;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    return { right: r.right, top: r.top, height: r.height };
  });
  const next = (await arrow(page, 'next').boundingBox())!;
  const points: [number, number][] = [];
  for (let x = words.right + 1; x < Math.min(next.x - 1, words.right + 30); x += 1) {
    for (let y = words.top + 2; y < words.top + words.height - 2; y += 1) points.push([x, y]);
  }
  const corner: [number, number] = [2, 2];
  const [background, ...seen] = await pixels(page, [corner, ...points]);
  const marked = points.filter((_, i) => !same(seen[i]!, background!, 40));
  expect(marked.length, 'something is drawn right after the month and year').toBeGreaterThan(8);
  const [x, y] = marked[Math.floor(marked.length / 2)]!;
  await page.mouse.click(x, y);
  expect(await page.evaluate(() => (window as any).__opened), 'tap on the arrow reaches the picker').toBe(true);
});

test("the planner's today mark moves at midnight, and the chosen night stays", async ({ open }) => {
  const page = await open({ at: '2026-10-20T23:59:00-07:00' });
  await openPlanner(page);
  await day(page, 'Oct 25').click();
  const plain = await mark(day(page, 'Oct 19'));
  const today = await mark(day(page, 'Oct 20'));
  expect(today).not.toBe(plain);
  await page.clock.runFor(2 * 60_000);
  await expect.poll(() => mark(day(page, 'Oct 21')), { message: 'the 21st is now today' }).toBe(today);
  expect(await mark(day(page, 'Oct 20')), 'the 20th is a plain day now').toBe(plain);
  await shows(page, 'Sun, Oct 25');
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

/** Minutes of the first length `pattern` captures. */
async function length(page: Page, pattern: RegExp): Promise<number> {
  const text = await screenText(page);
  const found = pattern.exec(text)?.[1];
  expect(found, `${pattern} in: ${text}`).toBeDefined();
  if (found === 'none') return 0;
  const [, h, m] = /(?:(\d+)h )?(\d+)m/.exec(found!)!;
  return Number(h ?? 0) * 60 + Number(m);
}

test('AC-19: Utqiagvik in June: no events, no dark, a full day of light', async ({ open }) => { // AC-19
  const page = await open({ spot: utqiagvik, at: '2026-06-21T12:00:00-08:00' });
  await openPlanner(page);
  await shows(page, 'Sun, Jun 21', "It doesn't get dark Sun night");
  await row(page, 'Sun stays up 24h 0m', 'Light all night 24h 0m', 'Horizon stays visible 24h 0m', 'Never fully dark 24h 0m');
  expect(await screenText(page)).toMatch(/\d+% lit/);
  await lacks(page, 'without moon');
});

test('AC-19: the last sunset in Utqiagvik has its own sunrise, and the next day none', async ({ open }) => { // AC-19
  const page = await open({ spot: utqiagvik, at: '2026-11-18T12:00:00-09:00' });
  await openPlanner(page);
  await shows(page, 'Wed, Nov 18');
  expect(await screenText(page)).toMatch(/Sunrise \/ sunset 12:\d\d PM 1:4[0-2] PM \d+m/);
  await day(page, 'Nov 19').click();
  await row(page, 'Sunrise / sunset Sun stays down none');
});

test('AC-19: polar night in Longyearbyen', async ({ open }) => { // AC-19
  const page = await open({ spot: longyearbyen, at: '2026-12-21T12:00:00+01:00' });
  await openPlanner(page);
  await shows(page, 'Mon, Dec 21', 'Sun stays down none', 'No first light', 'moonlight Mon night');
  const sum = (await length(page, /((?:\d+h )?\d+m) of moonlight/)) + (await length(page, /without moon: (none|(?:\d+h )?\d+m)/));
  expect(Math.abs(sum - 24 * 60), `moonlight + without moon = ${sum} min`).toBeLessThanOrEqual(2);
  const text = await screenText(page);
  const after = text.slice(text.indexOf('No first light'));
  expect(after.match(/\d{1,2}:\d{2} [AP]M/g)?.length, `nautical and astronomical times in: ${after}`).toBeGreaterThanOrEqual(4);
});

test('AC-19: Kotzebue in March', async ({ open }) => { // AC-19
  const page = await open({ spot: kotzebue, at: '2026-03-21T12:00:00-08:00' });
  await openPlanner(page);
  await shows(page, 'Sat, Mar 21', '7h 6m of moonlight Sat night', '15% lit', 'Dark without moon: 2h 37m',
    'Up until 4:23 AM Sun, then from 7:00 AM Sun');
  await row(page, 'First / last light civil 7:52 AM 10:05 PM 14h 13m');
});

test('a new fix in the planner recalculates for the new place and keeps the chosen date', async ({ open }) => {
  const page = await open({ at: AC1, gps: { kind: 'wait' } });
  await openPlanner(page);
  await day(page, 'Oct 31').click();
  await answer(page, 0, fixAt(yosemite));
  await expect.poll(async () => holds(await screenText(page), '6:01 PM')).toBe(true);
  await shows(page, 'Sat, Oct 31', '37.750° N');
});
