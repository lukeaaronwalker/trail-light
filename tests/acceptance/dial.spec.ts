// Story 002, AC-7 and AC-8: what the dial paints, read from the screen's pixels.
import {
  AC1, chooseAppearance, expect, hex, hours, kotzebue, dial, same, settingsButton, shows, test, utqiagvik,
  yosemite, backToToday, looks, type Rgb,
} from './app';
import type { Page } from '@playwright/test';

test.describe.configure({ mode: 'parallel' });

const RING = 124; // radius of the ring's middle, in the 350 box
const MOON = 97;
const LIGHT = {
  'daylight left': 'FFC61A', daylight: 'E9E2C4', civil: '9DBDD3', nautical: '54809F',
  astronomical: '234A66', dark: '0A1A27', background: 'F3F6F8', 'moon to come': 'FFFFFF',
  'moon passed': 'B4C0C9', text: '0F1B24',
};

const name = (c: Rgb) => Object.entries(LIGHT).find(([, h]) => same(c, hex(h), 3))?.[0] ?? `rgb(${c})`;
const moonPainted = (c: Rgb) => same(c, hex(LIGHT['moon to come']), 3) || same(c, hex(LIGHT['moon passed']), 3);

/** The light palette, whatever the hour, so one table of colors reads every case. */
async function light(page: Page) {
  await settingsButton(page).click();
  await chooseAppearance(page, 'Light');
  await backToToday(page).click();
  await looks(page, 'light');
}

async function hand(page: Page, degrees: number) {
  const d = await dial(page);
  // 135 is on the ring (110 to 138); 143 is past its outer edge, where the hand has ended. A tick
  // mark may be there, in another color.
  const seen = await d.colors([[degrees, 88], [degrees, 135], [degrees, 143], [degrees - 5, 88], [degrees + 5, 88]]);
  const [inside, over, past, ...beside] = seen.map(name);
  expect.soft([inside, over, ...beside], `hand at ${degrees}°: inside, over the ring, and 5° either side`)
    .toEqual(['text', 'text', 'background', 'background']);
  expect.soft(past, `past the ring's outer edge at ${degrees}°`).not.toBe('text');
}

async function ring(page: Page, expected: [string, number, string][]) {
  const d = await dial(page);
  const seen = await d.colors(expected.map(([, degrees]) => [degrees, RING]));
  expect(seen.map((c, i) => `${expected[i]![0]}: ${name(c)}`)).toEqual(expected.map(([at, , color]) => `${at}: ${color}`));
}

async function moonArc(page: Page, painted: number[], bare: number[]) {
  const d = await dial(page);
  const all = [...painted, ...bare];
  const seen = await d.colors(all.map((degrees) => [degrees, MOON]));
  expect(seen.map((c, i) => `${all[i]}° ${moonPainted(c) ? 'moon' : 'no moon'}`))
    .toEqual(all.map((degrees) => `${degrees}° ${painted.includes(degrees) ? 'moon' : 'no moon'}`));
}

test('AC-7: the ring, the hand and the moonlight arc match the times', async ({ open }) => { // AC-7
  const page = await open({ at: AC1, scale: 3 });
  await shows(page, 'Daylight left');
  await looks(page, 'light');
  await ring(page, [
    ['5:30 PM', hours(17, 30), 'daylight left'], ['6:00 PM', hours(18), 'civil'],
    ['6:27 PM', hours(18, 27), 'nautical'], ['6:57 PM', hours(18, 57), 'astronomical'],
    ['midnight', 0, 'dark'], ['5:30 AM', hours(5, 30), 'astronomical'], ['6:00 AM', hours(6), 'nautical'],
    ['6:28 AM', hours(6, 28), 'civil'], ['7:30 AM', hours(7, 30), 'daylight'], ['noon', hours(12), 'daylight'],
  ]);
  await hand(page, hours(17));
  await moonArc(page, [hours(18, 30), hours(1, 30)], [hours(17, 45), hours(2, 15)]);
  await shows(page, 'noon', 'midnight', '5:46', '6:41');
  await expect(page.getByRole('img', { name: /sunset/i })).toHaveAccessibleName(/sunrise/i);
});

test('AC-8: the night the clocks change counts elapsed hours', async ({ open }) => { // AC-8
  const page = await open({ spot: yosemite, at: '2026-11-01T08:30:00Z', scale: 3 });
  await shows(page, 'Sunrise in');
  await light(page);
  await hand(page, 22.5);
  await ring(page, [['before sunrise', 109, 'civil'], ['after sunrise', 113, 'daylight']]);
});

test('AC-8: moonlight in two parts leaves a gap', async ({ open }) => { // AC-8
  const page = await open({ spot: kotzebue, at: '2026-03-21T23:00:00-08:00', scale: 3 });
  await shows(page, 'Moonlight for');
  await light(page);
  await moonArc(page, [60, 111], [85]);
});

test('AC-8: in polar day the ring is daylight left all the way round, with no moon arc', async ({ open }) => { // AC-8
  const page = await open({ spot: utqiagvik, at: '2026-06-21T12:00:00-08:00', scale: 3 });
  await shows(page, 'Sun is up');
  await looks(page, 'light');
  // Off the whole hours, which also keeps clear of the hand at noon.
  const round = Array.from({ length: 24 }, (_, i) => i * 15 + 7.5);
  await ring(page, round.map((degrees) => [`${degrees}°`, degrees, 'daylight left']));
  await moonArc(page, [], round);
});
