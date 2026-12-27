// Story 002, AC-13 to AC-16: first run, failures, a saved fix and storage that refuses.
import {
  AC1, answer, asks, chooseAppearance, denied, expect, fixAt, grandCanyon, lacks, looks, pickADate, settingsButton,
  shows, test, timedOut, unavailable, visible, yosemite, backToToday, setGps,
} from './app';

test.describe.configure({ mode: 'parallel' });

const useMyLocation = 'Use my location';
const HINT = 'To use it without signal: tap Share, then Add to Home Screen, and open it once from there while you are still online.';

test('AC-13: first run waits for a tap before asking for location', async ({ open }) => { // AC-13
  const page = await open({ at: AC1, saved: false, gps: { kind: 'wait' } });
  await shows(page, 'Where are you?', 'Trail Light works out sun and moon times from your location. It stays on this phone.', HINT);
  await page.clock.runFor(2000);
  expect(await asks(page)).toBe(0);
  await expect(pickADate(page)).toHaveCount(0);
  await expect(settingsButton(page)).toBeVisible();
  await page.getByRole('button', { name: useMyLocation }).click();
  await shows(page, 'Finding you…', 'This can take 30 seconds.');
  await expect.poll(() => asks(page)).toBe(1);
  await expect(page.locator('main button:disabled, body button:disabled')).toHaveCount(1);
  await answer(page, 0, fixAt(grandCanyon));
  await shows(page, 'Daylight left', 'Sunset 5:46 PM', 'GPS fix just now');
});

test('AC-13: settings is reachable before there is a fix, and gives no way to the planner', async ({ open }) => { // AC-13
  const page = await open({ at: AC1, saved: false });
  await settingsButton(page).click();
  await shows(page, 'Settings', 'Appearance', 'Time of day');
  await expect(pickADate(page)).toHaveCount(0);
  await backToToday(page).click();
  await shows(page, 'Where are you?');
  expect(await asks(page)).toBe(0);
});

const FAILED = [
  ['denied', denied, ['Location is off for Trail Light', "Turn it on in the iPhone's Settings, under Privacy & Security, Location Services. Then try again."]],
  ['unavailable', unavailable, ['No GPS fix yet', 'Go where you can see open sky, then try again.']],
  ['timed out', timedOut, ['No GPS fix yet', 'Go where you can see open sky, then try again.']],
] as const;
for (const [name, gps, texts] of FAILED) {
  test(`AC-14: first run, GPS ${name}: says why and tries again`, async ({ open }) => { // AC-14
    const page = await open({ at: AC1, saved: false, gps });
    await page.getByRole('button', { name: useMyLocation }).click();
    await shows(page, ...texts);
    await setGps(page, fixAt(grandCanyon));
    await page.getByRole('button', { name: 'Try again' }).click();
    await shows(page, 'Daylight left', 'GPS fix just now');
  });
}

test("AC-15: a saved fix shows at once, and GPS's answer replaces it", async ({ open }) => { // AC-15
  const page = await open({ at: AC1, gps: { kind: 'wait' } });
  await shows(page, 'Daylight left', 'Sunset 5:46 PM', '36.100° N, 112.100° W', 'finding you…');
  await answer(page, 0, fixAt(yosemite));
  await shows(page, '37.750° N, 119.600° W', 'GPS fix just now');
  await lacks(page, 'finding you', '36.100° N');
});

for (const [name, gps, ending] of [
  ['denied', denied, 'location is off'], ['unavailable', unavailable, 'no new fix'], ['timed out', timedOut, 'no new fix'],
] as const) {
  test(`AC-15: GPS ${name} with a saved fix: the times stay and the line says so`, async ({ open }) => { // AC-15
    const page = await open({ at: AC1, gps });
    await shows(page, ending, 'Daylight left', 'Sunset 5:46 PM', '36.100° N, 112.100° W');
    await expect(page.getByRole('button', { name: /36\.100° N/ })).toHaveText(new RegExp(`${ending}\\s*$`));
  });
}

test('AC-16: storage that throws still opens, shows a fix and keeps Appearance until closed', async ({ open }) => { // AC-16
  const page = await open({ at: AC1, brokenStorage: true });
  await shows(page, 'Where are you?');
  await page.getByRole('button', { name: useMyLocation }).click();
  await shows(page, 'Daylight left', 'Sunset 5:46 PM', "can't be saved on this phone");
  await expect(page.getByRole('button', { name: /36\.100° N/ })).toHaveText(/can't be saved on this phone\s*$/);
  await settingsButton(page).click();
  await chooseAppearance(page, 'Dark');
  await looks(page, 'dark');
  await backToToday(page).click();
  await looks(page, 'dark');
  await pickADate(page).click();
  await looks(page, 'dark');
  await visible(page, false);
  await visible(page, true);
  await looks(page, 'dark');
});
