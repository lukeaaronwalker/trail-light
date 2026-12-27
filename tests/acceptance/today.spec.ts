// Story 002, what Today says: AC-1 to AC-6, the zone label (AC-9 to AC-11) and a moving "now" (AC-12).
import {
  AC1, answer, asks, chooseInPicker, day, denied, everest, expect, fairbanks, fiordland, fixAt,
  grandCanyon, kotzebue, lacks, openPlanner, arrow, pickADate, row, screenText, setGps, shows, test, timedOut,
  unavailable, utqiagvik, visible, yosemite, backToToday, type Spot,
} from './app';

test.describe.configure({ mode: 'parallel' });

async function acOneScreen(page: Parameters<typeof shows>[0]) {
  await shows(page, 'Daylight left', '46m', 'Sunset 5:46 PM', '7h 41m of moonlight tonight',
    'Waxing gibbous, 74% lit', 'Up 2:55 PM to 1:53 AM', 'MST, UTC−7');
  await row(page,
    'This evening Wed morning',
    '5:46 PM in 46m 6:41 AM in 13h 41m',
    '6:12 PM in 1h 12m 6:15 AM in 13h 15m',
    '6:42 PM in 1h 42m 5:45 AM in 12h 45m',
    '7:11 PM in 2h 11m 5:15 AM in 12h 15m');
  await shows(page, 'Sunset / sunrise', 'Last / first light', 'Horizon gone / back', 'Full dark starts / ends');
}

test('AC-1: by day: daylight left, moonlight and the table with countdowns', async ({ open }) => { // AC-1
  const page = await open({ at: AC1 });
  await acOneScreen(page);
  await shows(page, 'GPS fix just now');
});

test('AC-2: after dark: sunrise countdown and only what is still ahead, in time order', async ({ open }) => { // AC-2
  const page = await open({ at: '2026-10-20T21:30:00-07:00' });
  await shows(page, 'Sunrise in', '9h 11m', '6:41 AM', 'Moonlight for 4h 23m more');
  await row(page, 'Moon sets 1:53 AM 4h 23m', '5:15 AM 7h 45m', '5:45 AM 8h 15m', '6:15 AM 8h 45m', 'Sunrise 6:41 AM 9h 11m');
  const text = await screenText(page);
  const order = ['Moon sets', 'Full dark ends', 'Horizon back', 'First light'].map((label) => text.indexOf(label));
  expect(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1]!)), `list order in: ${text}`).toBe(true);
  expect(text.lastIndexOf('Sunrise'), text).toBeGreaterThan(order[3]!);
  await lacks(page, 'This evening', 'Sunset / sunrise', /passed/);
});

test('AC-3: at dusk the table stays and a passed time says so', async ({ open }) => { // AC-3
  const page = await open({ at: '2026-10-20T17:50:00-07:00' });
  await shows(page, 'Sunrise in', '12h 51m', 'This evening', 'Sunset / sunrise');
  await row(page, '5:46 PM passed 6:41 AM', '6:12 PM in 22m');
});

const MOON: [string, Spot, string, string[]][] = [
  ['the moon has set before dawn', grandCanyon, '2026-10-21T02:30:00-07:00', ['No more moonlight tonight', 'Sunrise in', '4h 11m', 'Full dark ends']],
  ['new moon', grandCanyon, '2026-11-08T20:00:00-07:00', ['No moonlight tonight', 'New moon, 0% lit']],
  ['moonrise late at night', yosemite, '2026-10-31T20:00:00-07:00', ['Moonlight from 11:20 PM PDT for 7h 37m', 'Waning gibbous, 56% lit', 'Up from 11:20 PM PDT']],
  ['the first of two stretches', kotzebue, '2026-03-21T23:00:00-08:00', ['Moonlight for 5h 23m more', 'Up until 4:23 AM, then from 7:00 AM']],
  ['between two stretches', kotzebue, '2026-03-22T05:00:00-08:00', ['Moonlight from 7:00 AM for 48m', 'Up until 4:23 AM, then from 7:00 AM']],
  ['a night that never gets dark', utqiagvik, '2026-06-21T12:00:00-08:00', ["It doesn't get dark tonight"]],
];
for (const [name, spot, at, expected] of MOON) {
  test(`AC-4: the moon row: ${name}`, async ({ open }) => { // AC-4
    const page = await open({ spot, at });
    await shows(page, ...expected);
  });
}

test("AC-4: the moon's times leave out a moonset in that afternoon's daylight", async ({ open }) => { // AC-4
  const page = await open({ at: '2026-11-01T17:00:00-07:00' });
  await shows(page, 'of moonlight tonight');
  const text = await screenText(page);
  expect(text).toMatch(/Up from \d{1,2}:\d{2} AM/);
  expect(text).not.toMatch(/1:3[123] PM|Up until/);
});

test('AC-4: after the moon sets, the list starts with Full dark ends', async ({ open }) => { // AC-4
  const page = await open({ at: '2026-10-21T02:30:00-07:00' });
  await shows(page, 'No more moonlight tonight');
  const text = await screenText(page);
  const list = text.slice(text.indexOf('Up 2:5'));
  const first = /Moon sets|Moon rises|Full dark ends|Horizon back|First light/.exec(list)?.[0];
  expect(first, text).toBe('Full dark ends');
});

test('AC-5: polar day: no sunset, and each level says why', async ({ open }) => { // AC-5
  const page = await open({ spot: utqiagvik, at: '2026-06-21T12:00:00-08:00' });
  await shows(page, 'Sun is up', 'No sunset', 'in the next 48 hours', 'Sun stays up', 'Light all night',
    'Horizon stays visible', 'Never fully dark');
});

test('AC-5: polar night: no sunrise', async ({ open }) => { // AC-5
  const page = await open({ spot: utqiagvik, at: '2026-12-21T12:00:00-09:00' });
  await shows(page, 'Sun is down', 'No sunrise', 'in the next 48 hours');
});

test('AC-6: a time on another date says which day', async ({ open }) => { // AC-6
  const page = await open({ spot: fairbanks, at: '2026-06-21T00:20:00-08:00' });
  await shows(page, 'Daylight left', '26m', 'Sunset 12:46 AM');
  await openPlanner(page);
  await day(page, 'Jun 20').click();
  await shows(page, 'Night of Sat, Jun 20');
  await row(page, 'Sat evening Sun morning', '12:46 AM Sun 2:59 AM');
});

test('AC-6: a countdown of a day or more says which day it ends', async ({ open }) => { // AC-6
  const page = await open({ spot: utqiagvik, at: '2026-08-01T00:00:00-08:00' });
  await shows(page, 'Daylight left 26h 1m Sunset 2:01 AM Sun');
});

const LABELS: [string, Spot, string, string][] = [
  ['Grand Canyon in July', grandCanyon, '2026-07-15', 'MST, UTC−7'],
  ['Grand Canyon in December', grandCanyon, '2026-12-15', 'MST, UTC−7'],
  ['Yosemite in July', yosemite, '2026-07-15', 'PDT, UTC−7'],
  ['Yosemite in December', yosemite, '2026-12-15', 'PST, UTC−8'],
  ['Fiordland', fiordland, '2026-12-27', 'New Zealand Daylight Time, UTC+13'],
  ['Everest', everest, '2026-07-15', 'Nepal Time, UTC+5:45'],
  ['Everest in December', everest, '2026-12-15', 'Nepal Time, UTC+5:45'],
];
for (const [name, spot, date, label] of LABELS) {
  test(`AC-9: the zone and offset are beside the times: ${name}`, async ({ open }) => { // AC-9
    const page = await open({ spot, at: new Date(`${date}T03:00:00Z`).toISOString() });
    await shows(page, label);
    await openPlanner(page);
    await shows(page, label);
  });
}

test('AC-9: the label follows the date shown, not today', async ({ open }) => { // AC-9
  const page = await open({ spot: yosemite, at: '2026-07-15T12:00:00-07:00' });
  await shows(page, 'PDT, UTC−7');
  await openPlanner(page);
  await chooseInPicker(page, '2026-12-15');
  await shows(page, 'Night of Tue, Dec 15', 'PST, UTC−8');
  await lacks(page, 'PDT');
  await backToToday(page).click();
  await shows(page, 'PDT, UTC−7');
});

test('AC-10: on the night the clocks change, each time carries its own zone', async ({ open }) => { // AC-10
  const page = await open({ spot: yosemite, at: '2026-10-31T17:00:00-07:00' });
  await shows(page, 'PDT, UTC−7, then PST, UTC−8', '6:01 PM PDT', '6:28 PM PDT', '5:57 AM PST', '6:24 AM PST');
  await openPlanner(page);
  await shows(page, 'Night of Sat, Oct 31', 'PDT, UTC−7, then PST, UTC−8', '6:01 PM PDT', '6:28 PM PDT',
    '5:57 AM PST', '6:24 AM PST');
  await chooseInPicker(page, '2026-11-01');
  await shows(page, 'Night of Sun, Nov 1', 'PST, UTC−8');
  await lacks(page, 'PDT', ', then PST');
});

test("AC-10: on the change night the center's time drops the word Sunset", async ({ open }) => { // AC-10
  const page = await open({ spot: yosemite, at: '2026-10-31T17:00:00-07:00' });
  await shows(page, 'Daylight left 1h 1m 6:01 PM PDT');
});

test('AC-10: the countdown across the change is in real hours', async ({ open }) => { // AC-10
  const page = await open({ spot: yosemite, at: '2026-11-01T08:30:00Z' });
  await shows(page, 'Sunrise in', '5h 54m', '6:24 AM PST');
});

for (const [name, gps] of [['denied', denied], ['unavailable', unavailable], ['timed out', timedOut]] as const) {
  test(`AC-11: the saved place's zone, not the phone's (GPS ${name})`, async ({ open }) => { // AC-11
    const page = await open({ at: AC1, zone: 'America/Chicago', gps });
    await acOneScreen(page);
  });
}

test('AC-12: the countdown moves at the minute without a touch', async ({ open }) => { // AC-12
  const page = await open({ at: '2026-10-20T17:00:00-07:00' });
  await shows(page, '46m');
  await page.clock.runFor(60_000);
  await expect.poll(() => screenText(page)).toMatch(/\b45m\b/);
});

test('AC-12: opened mid-minute, it turns when the clock minute does', async ({ open }) => { // AC-12
  const page = await open({ at: '2026-10-20T17:00:40-07:00' });
  await shows(page, '46m');
  await page.clock.runFor(21_000);
  await expect.poll(() => screenText(page)).toMatch(/\b45m\b/);
});

test('AC-12: after a night asleep, nothing old is left within a second of returning', async ({ open }) => { // AC-12
  const page = await open({ at: AC1 });
  await shows(page, 'Daylight left', '46m', 'GPS fix just now');
  await setGps(page, unavailable);
  await visible(page, false);
  await page.clock.setSystemTime(new Date('2026-10-21T08:00:00-07:00')); // no timer fires: the phone slept
  await visible(page, true);
  await page.clock.runFor(900);
  await shows(page, 'Daylight left', '9h 45m', 'Sunset 5:45 PM', 'Thu morning', 'GPS fix 15h ago');
  await lacks(page, /(?<!\dh )\b46m\b/, 'Wed morning', '5:46 PM', 'just now');
});

// --- Experience: the location line and what happens to it ---

test('the location line gives coordinates, zone and the age of the fix', async ({ open }) => {
  const page = await open({ at: AC1, gps: unavailable });
  await shows(page, '36.100° N, 112.100° W', 'MST, UTC−7', 'GPS fix just now');
  await page.clock.fastForward('25:00');
  await shows(page, 'GPS fix 25m ago');
  await page.clock.setSystemTime(new Date('2026-10-23T17:00:00-07:00'));
  await visible(page, true);
  await page.clock.runFor(900);
  await shows(page, 'Old GPS fix, 3d ago');
});

test('tapping the location line asks again, and only the latest answer is shown', async ({ open }) => {
  const page = await open({ at: AC1, gps: { kind: 'wait' } });
  await shows(page, 'finding you…');
  await page.getByRole('button', { name: /36\.100° N/ }).click();
  await expect.poll(() => asks(page)).toBe(2);
  await answer(page, 1, fixAt(yosemite));
  await shows(page, '37.750° N, 119.600° W');
  await answer(page, 0, fixAt(kotzebue));
  await page.clock.runFor(1000);
  await lacks(page, '66.900° N');
  await shows(page, '37.750° N, 119.600° W');
});

test('returning to the app asks for a new fix and keeps the planner and its chosen date', async ({ open }) => {
  const page = await open({ at: AC1 });
  await openPlanner(page);
  await day(page, 'Oct 25').click();
  const before = await asks(page);
  await setGps(page, fixAt(yosemite));
  await visible(page, false);
  await page.clock.setSystemTime(new Date('2026-10-22T09:00:00-07:00'));
  await visible(page, true);
  await page.clock.runFor(900);
  await expect.poll(() => asks(page)).toBeGreaterThan(before);
  await shows(page, 'Night of Sun, Oct 25');
});

test('a phone clock outside 1951 to 2099 says so', async ({ open }) => {
  const page = await open({ at: '2100-03-01T12:00:00Z' });
  await shows(page, "Can't work out the sky for this date. Check the phone's clock.");
  await pickADate(page).click();
  await shows(page, "Can't work out the sky for this date. Check the phone's clock.");
  await expect(backToToday(page)).toBeVisible();
  await expect(arrow(page, 'previous')).toBeHidden();
  await expect(arrow(page, 'next')).toBeHidden();
  await expect(page.locator('input[type=date]')).toBeHidden();
  await lacks(page, /January|February|March|April|May|June|July|August|September|October|November|December/);
});

test('a day-old fix is called old and tagged; a few minutes ahead of the clock is not', async ({ open }) => {
  const old = await open({ at: AC1, gps: unavailable, fixedAt: '2026-10-19T13:00:00-07:00' });
  await shows(old, 'Old GPS fix, 28h ago');
  const under = await open({ at: AC1, gps: unavailable, fixedAt: '2026-10-19T18:00:00-07:00' });
  await shows(under, 'GPS fix 23h ago');
  await lacks(under, 'Old GPS fix');
  const ahead = await open({ at: AC1, gps: unavailable, fixedAt: '2026-10-20T17:05:00-07:00' });
  await shows(ahead, 'GPS fix just now');
  await lacks(ahead, 'Old GPS fix');
});

for (const [name, gps, ending] of [['unavailable', unavailable, 'no new fix'], ['denied', denied, 'location is off']] as const) {
  test(`a place that couldn't be saved stays when the next request is ${name}, though an older one is saved`, async ({ open }) => {
    const page = await open({ at: AC1, gps: fixAt(yosemite), fullStorage: true });
    await shows(page, '37.750° N, 119.600° W', "can't be saved on this phone");
    await setGps(page, gps);
    await page.getByRole('button', { name: /37\.750° N/ }).click();
    await shows(page, ending);
    await shows(page, '37.750° N, 119.600° W');
    await lacks(page, '36.100° N');
  });
}
