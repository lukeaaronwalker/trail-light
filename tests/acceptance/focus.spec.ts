// Story 003, AC-17 and AC-18: what the dial counts down to.
import {
  AC1, backToToday, dial, expect, focusChoice, holds, hours, inSettings, openPlanner, screenText, settingsButton, shows,
  test, fairbanks, longyearbyen, utqiagvik, grandCanyon, type Focus, type Spot,
} from './app';
import type { Page } from '@playwright/test';

test.describe.configure({ mode: 'parallel' });

/** Words on screen by where they sit: the dial's center, or the times round its rim. */
async function words(page: Page) {
  const d = await dial(page);
  return page.evaluate(({ x, y, unit }) => {
    const center: string[] = [];
    const rim: { text: string; box: { left: number; right: number; top: number; bottom: number } }[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement!;
      const text = node.textContent!.trim();
      if (!text || el.closest('title, desc') || !el.checkVisibility({ visibilityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (r.width <= 1) continue;
      const out = Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y) / unit;
      if (out < 90) center.push(text);
      else if (out > 135 && out < 215 && /^\d{1,2}:\d{2}$/.test(text)) rim.push({ text, box: r.toJSON() });
    }
    return { center: center.join(' ').replace(/\s+/g, ' '), rim };
  }, { x: d.x, y: d.y, unit: d.unit });
}

async function center(page: Page, expected: string) {
  await expect.poll(async () => {
    const seen = (await words(page)).center;
    return holds(seen, expected) && seen.length === expected.length ? expected : seen;
  }, { timeout: 4000 }).toBe(expected);
}

const minutes = (time: string) => { const [h, m] = time.split(':').map(Number); return (h! % 12) * 60 + m!; };

async function rim(page: Page, expected: string[]) {
  await expect.poll(async () => {
    const seen = (await words(page)).rim.map((r) => r.text);
    const all = seen.length === expected.length
      && expected.every((e) => seen.some((s) => Math.abs(minutes(s) - minutes(e)) <= 1));
    return all ? expected : seen;
  }, { timeout: 4000 }).toEqual(expected);
}

const choose = (page: Page, focus: Focus) => inSettings(page, () => focusChoice(page, focus).check());

const TABLE: [Focus, string, string, string[]][] = [
  ['Sunset and sunrise', 'Daylight left 46m Sunset 5:46 PM', 'Sunrise in 9h 11m 6:41 AM', ['5:46', '6:41']],
  ['Last and first light', 'Last light in 1h 12m 6:12 PM', 'First light in 8h 45m 6:15 AM', ['6:12', '6:15']],
  ['Horizon gone and back', 'Horizon gone in 1h 42m 6:42 PM', 'Horizon back in 8h 15m 5:45 AM', ['6:42', '5:45']],
  ['Full dark', 'Full dark in 2h 11m 7:11 PM', 'Full dark ends in 7h 45m 5:15 AM', ['7:11', '5:15']],
];
for (const [focus, atFive, atNight, rimTimes] of TABLE) {
  test(`003 AC-17: ${focus}: the center, the rim and the dial's spoken name`, async ({ open }) => { // 003 AC-17
    for (const [at, text] of [[AC1, atFive], ['2026-10-20T21:30:00-07:00', atNight]] as const) {
      const page = await open({ at });
      await choose(page, focus);
      await center(page, text);
      await rim(page, rimTimes);
      const spoken = (time: string) => page.getByRole('img', { name: new RegExp(`(?<!\\d)${time}`) });
      await expect(spoken(rimTimes[0]!).and(spoken(rimTimes[1]!))).toHaveCount(1);
    }
  });
}

test('003 AC-17: the four choices, sunset first, apply at once and are kept', async ({ open }) => { // 003 AC-17
  const page = await open({ at: AC1 });
  await settingsButton(page).click();
  await shows(page, 'Dial focus: what the dial counts down to', 'Civil dusk and dawn', 'Nautical dusk and dawn',
    'Astronomical dusk and dawn');
  await expect(focusChoice(page, 'Sunset and sunrise')).toBeChecked();
  await focusChoice(page, 'Horizon gone and back').check();
  await page.reload();
  await center(page, 'Horizon gone in 1h 42m 6:42 PM');
  await settingsButton(page).click();
  await expect(focusChoice(page, 'Horizon gone and back')).toBeChecked();
});

for (const [at, text] of [
  ['2026-10-20T18:00:00-07:00', 'Last light in 12m 6:12 PM'],
  ['2026-10-20T18:30:00-07:00', 'First light in 11h 45m 6:15 AM'],
  ['2026-10-21T06:30:00-07:00', 'Last light in 11h 41m 6:11 PM'],
] as const) {
  test(`003 AC-17: Last and first light turns at its own dusk and dawn: ${at.slice(8, 16)}`, async ({ open }) => { // 003 AC-17
    const page = await open({ at });
    await choose(page, 'Last and first light');
    await center(page, text);
  });
}

test('003 AC-17: the ring, moon, hand, table, planner and appearance ignore the focus', async ({ open }) => { // 003 AC-17
  const page = await open({ at: AC1 });
  const seen = async () => {
    await shows(page, 'Pick a date');
    const d = await dial(page);
    const angles = Array.from({ length: 48 }, (_, i) => i * 7.5 + 3);
    const paint = await d.colors([...angles.map((a) => [a, 124] as [number, number]),
      ...angles.map((a) => [a, 97] as [number, number]), [hours(17), 135], [2, 160]]);
    const text = await screenText(page);
    const table = text.slice(text.indexOf('of moonlight tonight'), text.indexOf('flat horizon'));
    await openPlanner(page);
    const planner = await screenText(page);
    await backToToday(page).click();
    return { paint, table, planner };
  };
  const before = await seen();
  await choose(page, 'Full dark');
  await center(page, 'Full dark in 2h 11m 7:11 PM');
  expect(await seen()).toEqual(before);
});

test('003 AC-17: rim times close together are moved apart', async ({ open }) => { // 003 AC-17
  // Near 48.5° north, full dark lasts under an hour at the June solstice: the two times would overlap.
  const glacier: Spot = { latitude: 48.5, longitude: -113.8, zone: 'America/Denver' };
  const page = await open({ spot: glacier, at: '2026-06-21T12:00:00-06:00' });
  await choose(page, 'Full dark');
  await shows(page, 'Full dark in');
  const [a, b, ...more] = (await words(page)).rim.map((r) => r.box);
  expect(more).toEqual([]);
  expect(b, 'two rim times').toBeDefined();
  const overlap = a!.left < b!.right && b!.left < a!.right && a!.top < b!.bottom && b!.top < a!.bottom;
  expect(overlap, JSON.stringify([a, b])).toBe(false);
});

const NEVER: [string, Spot, string, Focus, string][] = [
  ['light all night', utqiagvik, '2026-06-21T12:00:00-08:00', 'Last and first light', 'Still light No dusk in the next 48 hours'],
  ['horizon visible', utqiagvik, '2026-06-21T12:00:00-08:00', 'Horizon gone and back', 'Horizon visible No dusk in the next 48 hours'],
  ['never fully dark', fairbanks, '2026-06-21T00:20:00-08:00', 'Full dark', 'Not fully dark No dusk in the next 48 hours'],
  ['no light', longyearbyen, '2026-12-21T12:00:00+01:00', 'Last and first light', 'Light is gone No dawn in the next 48 hours'],
];
for (const [name, spot, at, focus, text] of NEVER) {
  test(`003 AC-18: ${name}: the center says so and the rim has no times`, async ({ open }) => { // 003 AC-18
    const page = await open({ spot, at });
    await choose(page, focus);
    await center(page, text);
    await rim(page, []);
  });
}

test('003 AC-18: a level that is crossed again within 48 hours is counted to', async ({ open }) => { // 003 AC-18
  const page = await open({ spot: grandCanyon, at: AC1 });
  await choose(page, 'Full dark');
  await center(page, 'Full dark in 2h 11m 7:11 PM');
});
