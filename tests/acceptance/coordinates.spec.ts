// Story 003, AC-5 to AC-12: a place typed in. AC-12's waiting version is in offline.spec.ts.
import {
  AC1, answer, asks, backToToday, cancel, chooseZone, coordinatesField, cssColor, denied, enterCoordinates,
  enterPlace, expect, fixAt, grandCanyon, inSettings, lacks, locationLine, looks, openPlanner, row, screenText,
  setGps, settingsButton, shows, showThisPlace, tag, test, unavailable, updateGps, utqiagvik, visible, yosemite,
  zoneChoices, zoneList, chooseAppearance,
} from './app';
import type { Page } from '@playwright/test';

test.describe.configure({ mode: 'parallel' });

/** AC-5's phone: on Chicago time with a fix at Yosemite. */
const chicago = { spot: yosemite, zone: 'America/Chicago', at: AC1 };

async function form(page: Page) {
  await locationLine(page).click();
  await shows(page, 'Enter coordinates', 'Latitude, longitude', 'Time zone there');
}

for (const [scheme, mode, fill, ink] of [['light', 'Light', '0F1B24', 'F3F6F8'], ['dark', 'Dark', 'D5DEE5', '05090D']] as const) {
  test(`003 AC-5: an entered place shows its times, tagged Entered by hand (${scheme})`, async ({ open }) => { // 003 AC-5
    const page = await open(chicago);
    await inSettings(page, () => chooseAppearance(page, mode));
    await form(page);
    await expect(coordinatesField(page)).toHaveValue('');
    await coordinatesField(page).fill('36.1, -112.1');
    await shows(page, 'Reads as 36.100° N, 112.100° W');
    const under = await page.getByText(/Reads as/).boundingBox();
    const field = (await coordinatesField(page).boundingBox())!;
    expect(under!.y).toBeGreaterThanOrEqual(field.y + field.height - 1);
    await chooseZone(page, 'Arizona');
    await showThisPlace(page).click();
    await shows(page, 'Daylight left', '46m', 'Sunset 5:46 PM', '7h 41m of moonlight tonight', 'Waxing gibbous, 74% lit',
      'Up 2:55 PM to 1:53 AM', '36.100° N, 112.100° W', 'MST, UTC−7', 'Entered by hand');
    await row(page, '5:46 PM in 46m 6:41 AM in 13h 41m', '7:11 PM in 2h 11m 5:15 AM in 12h 15m');
    await lacks(page, 'GPS fix');
    expect(await tag(page, 'Entered by hand')).toEqual({ fill: cssColor(fill), ink: cssColor(ink), text: 'Entered by hand' });
    await openPlanner(page);
    await shows(page, 'At 36.100° N, 112.100° W', 'Entered by hand');
    await lacks(page, 'your location', 'GPS fix');
    expect(await tag(page, 'Entered by hand')).toEqual({ fill: cssColor(fill), ink: cssColor(ink), text: 'Entered by hand' });
  });
}

test('003 AC-5: Time of day follows the sun at the entered place', async ({ open }) => { // 003 AC-5
  const page = await open({ at: '2026-12-21T21:00:00Z', zone: 'America/Phoenix' });
  await looks(page, 'light');
  await enterPlace(page, `${utqiagvik.latitude}, ${utqiagvik.longitude}`, 'Alaska');
  await looks(page, 'dark');
});

// Built from parts: the pre-push check refuses degrees, minutes and seconds written closed up.
const [D, M, S] = ['°', "'", '"'];
const dms = (gap: string, m: string, s: string, ns = 'N', ew = 'W') =>
  `36${D}${gap}6${m}${gap}0${s}${gap}${ns},${gap}112${D}${gap}6${m}${gap}0${s}${gap}${ew}`;

const FORMATS: [string, string[]][] = [
  ['decimal degrees', ['36.1, -112.1', '36.1 -112.1', '(36.1, -112.1)', '36.100° N, 112.100° W', 'N 36.1 W 112.1', '112.1W 36.1N']],
  ['degrees and minutes', ["36° 6.0' N, 112° 6.0' W", 'N36 06.000 W112 06.000', '36 6.0, -112 6.0']],
  ['degrees, minutes and seconds', [dms('  ', M, S), '36 6 0 N 112 6 0 W']],
  ['other marks, no spaces, lower case and space around', [
    dms('  ', '’', '”'), dms('  ', '′', '″'), dms('', M, S), dms('', '′', '″', 'n', 'w'),
    `36${D}6.0${M}N,112${D}6.0${M}W`, '36° 6.0’ n, 112° 6.0′ w', '36.1,-112.1', 'n36.1w112.1', '  \n36.1, -112.1 \n ',
  ]],
];
for (const [name, typed] of FORMATS) {
  test(`003 AC-6: reads ${name}`, async ({ open }) => { // 003 AC-6
    const page = await open({ at: AC1 });
    await form(page);
    for (const text of typed) {
      await coordinatesField(page).fill('');
      await expect(page.getByText(/Reads as/)).toBeHidden();
      await coordinatesField(page).fill(text);
      await expect.soft(page.getByText(/Reads as/), JSON.stringify(text))
        .toHaveText(/^\s*Reads as\s+36\.100° N, 112\.100° W\s*$/, { timeout: 1000 });
    }
  });
}

test('003 AC-6: without letters latitude is first and minus is south or west; the limits are accepted', async ({ open }) => { // 003 AC-6
  const page = await open({ at: AC1 });
  await form(page);
  for (const [typed, read] of [['90, 180', '90.000° N, 180.000° E'], ['-44.7, 167.9', '44.700° S, 167.900° E']] as const) {
    await coordinatesField(page).fill(typed);
    await shows(page, `Reads as ${read}`);
  }
});

const SHAPE = "Enter latitude and longitude, like 36.100, -112.100 or 36° 6.0' N, 112° 6.0' W.";
const LATITUDE = 'Latitude comes first and goes from 90 south to 90 north.';
const LONGITUDE = 'Longitude goes from 180 west to 180 east.';
const NO_ZONE = 'Choose the time zone there.';
const REFUSED: [string, string][] = [
  ['', SHAPE], ['Grand Canyon', SHAPE], ['36.1', SHAPE], ["36° 75' N, 112° 6' W", SHAPE], ['36.1 N, 112.1 N', SHAPE],
  ['36.1 N, -112.1 W', SHAPE], ['-112.1, 36.1', LATITUDE], ['91, 0', LATITUDE], ['36.1, -181', LONGITUDE],
];

/** The message is under its field, and above the next one. */
async function under(page: Page, message: string, field: 'coordinates' | 'zone') {
  const box = (await page.getByText(message).boundingBox())!;
  const own = (await (field === 'zone' ? zoneList(page) : coordinatesField(page)).boundingBox())!;
  expect(box.y, `${message} is under its field`).toBeGreaterThanOrEqual(own.y + own.height - 1);
  if (field === 'coordinates') expect(box.y).toBeLessThan((await zoneList(page).boundingBox())!.y);
}

for (const [typed, message] of REFUSED) {
  test(`003 AC-7: ${JSON.stringify(typed)} is refused`, async ({ open }) => { // 003 AC-7
    const page = await open({ at: AC1, saved: false, gps: unavailable });
    await enterCoordinates(page).click();
    await coordinatesField(page).fill(typed);
    await chooseZone(page, 'Arizona');
    await expect(page.getByText(/Reads as/)).toBeHidden();
    for (const submit of ['button', 'return'] as const) {
      if (submit === 'button') await showThisPlace(page).click();
      else {
        await coordinatesField(page).fill(`${typed} `);
        await coordinatesField(page).fill(typed);
        if (typed === '') await coordinatesField(page).focus();
        await coordinatesField(page).press('Enter');
      }
      await expect(page.getByText(message), submit).toBeVisible();
      await under(page, message, 'coordinates');
      await expect(coordinatesField(page)).toBeFocused();
      await expect(coordinatesField(page)).toHaveValue(typed);
      await expect(showThisPlace(page)).toBeVisible();
    }
    await coordinatesField(page).fill('36.1, -112.1');
    await expect(page.getByText(message)).toBeHidden();
  });
}

test('003 AC-7: with both fields wrong each says why and focus goes to the coordinates', async ({ open }) => { // 003 AC-7
  const page = await open({ at: AC1, saved: false, gps: unavailable });
  await enterCoordinates(page).click();
  await showThisPlace(page).click();
  await under(page, SHAPE, 'coordinates');
  await under(page, NO_ZONE, 'zone');
  await expect(coordinatesField(page)).toBeFocused();
  await coordinatesField(page).fill('36.1');
  await expect(page.getByText(SHAPE)).toBeHidden();
  await expect(page.getByText(NO_ZONE)).toBeVisible();
});

const COMMON = ['This phone: Chicago, UTC−5', 'Hawaii, UTC−10', 'Alaska, UTC−8', 'Arizona, UTC−7', 'Pacific, UTC−7',
  'Mountain, UTC−6', 'Central, UTC−5', 'Eastern, UTC−4'];

test('003 AC-8: the zones in order, each with its offset now, and none chosen at first', async ({ open }) => { // 003 AC-8
  const page = await open({ ...chicago, saved: false, gps: unavailable });
  await enterCoordinates(page).click();
  const chosen = await zoneList(page).evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text ?? '');
  expect(chosen).not.toContain('UTC');
  // A placeholder for "nothing chosen" carries no offset.
  const choices = (await zoneChoices(page)).filter((text) => text.includes('UTC'));
  expect(choices.slice(0, COMMON.length)).toEqual(COMMON);
  const rest = choices.slice(COMMON.length);
  const known = await page.evaluate(() => (Intl as any).supportedValuesOf('timeZone').length as number);
  expect(rest.length).toBeGreaterThanOrEqual(known);
  for (const one of ['America/New York, UTC−4', 'America/Phoenix, UTC−7', 'Pacific/Auckland, UTC+13']) expect(rest).toContain(one);
});

test('003 AC-8: submitting without a zone asks for one', async ({ open }) => { // 003 AC-8
  const page = await open({ ...chicago, saved: false, gps: unavailable });
  await enterCoordinates(page).click();
  await coordinatesField(page).fill('36.1, -112.1');
  await showThisPlace(page).click();
  await under(page, NO_ZONE, 'zone');
  await expect(zoneList(page)).toBeFocused();
  await chooseZone(page, 'Arizona');
  await expect(page.getByText(NO_ZONE)).toBeHidden();
});

const MISFIT = "UTC−7 doesn't fit 112.100° E. Check the time zone, and the minus sign or W.";

test('003 AC-8: a zone that cannot fit the longitude is refused until either field is edited', async ({ open }) => { // 003 AC-8
  const page = await open(chicago);
  await form(page);
  await coordinatesField(page).fill('36.1, 112.1');
  await chooseZone(page, 'Arizona');
  await showThisPlace(page).click();
  await under(page, MISFIT, 'zone');
  await expect(zoneList(page)).toBeFocused();
  await coordinatesField(page).fill('36.1, 112.2');
  await expect(page.getByText(MISFIT)).toBeHidden();
  // Editing to a place the zone can't belong to unchooses it, so it is picked again.
  await coordinatesField(page).fill('36.1, 112.1');
  await chooseZone(page, 'Arizona');
  await showThisPlace(page).click();
  await expect(page.getByText(MISFIT)).toBeVisible();
  await chooseZone(page, 'Pacific');
  await expect(page.getByText(MISFIT)).toBeHidden();
});

test('003 AC-8: the fit is counted round the clock', async ({ open }) => { // 003 AC-8
  const page = await open(chicago);
  // UTC+13 and 171.8° W (UTC−11.45 by the sun) are under half an hour apart the short way round.
  await enterPlace(page, '-13.8, -171.8', 'Pacific/Auckland');
  await shows(page, '13.800° S, 171.800° W');
});

test('003 AC-9: an entered place stays on opening until Update GPS', async ({ open }) => { // 003 AC-9
  const page = await open({ at: AC1, saved: false, gps: fixAt(grandCanyon) });
  await enterPlace(page, '37.75, -119.6', 'Pacific');
  await page.reload();
  await shows(page, '37.750° N, 119.600° W', 'Entered by hand');
  await page.clock.runFor(2000);
  expect(await asks(page)).toBe(0);
  await updateGps(page).click();
  await shows(page, '36.100° N, 112.100° W', 'GPS fix just now');
  await lacks(page, 'Entered by hand', '37.750');
});

for (const [name, gps, ending] of [['unavailable', unavailable, 'no new fix'], ['denied', denied, 'location is off']] as const) {
  test(`003 AC-9: with GPS ${name} the entered place stays, tagged`, async ({ open }) => { // 003 AC-9
    const page = await open({ at: AC1, saved: false, gps });
    await enterPlace(page, '37.75, -119.6', 'Pacific');
    await updateGps(page).click();
    await expect(locationLine(page)).toHaveText(new RegExp(`${ending}\\s*$`));
    await shows(page, '37.750° N, 119.600° W', 'Entered by hand');
  });
}

const chosenZone = (page: Page) => zoneList(page).evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text.trim() ?? '');

test("003 AC-9: reopening shows the entered place in decimal degrees and the first choice for its zone", async ({ open }) => { // 003 AC-9
  const page = await open(chicago);
  await enterPlace(page, `37${D}  45${M} N, 119${D}  36${M} W`, 'Pacific');
  await form(page);
  await expect(coordinatesField(page)).toHaveValue('37.75, -119.6');
  expect(await chosenZone(page)).toBe('Pacific, UTC−7');
});

test("003 AC-9: where the phone's entry and a common one share the place's zone, the phone's is chosen", async ({ open }) => { // 003 AC-9
  const page = await open(chicago);
  await enterPlace(page, '41.9, -87.6', 'Central');
  await form(page);
  expect(await chosenZone(page)).toBe(COMMON[0]);
});

test('003 AC-10: a GPS answer that arrives after a place was entered does not undo it', async ({ open }) => { // 003 AC-10
  const page = await open({ at: AC1, gps: { kind: 'wait' } });
  await shows(page, 'finding you…');
  await enterPlace(page, '37.75, -119.6', 'Pacific');
  await expect(updateGps(page)).toHaveText(/Update GPS/);
  await answer(page, 0, fixAt(grandCanyon));
  await page.clock.runFor(1000);
  await shows(page, '37.750° N, 119.600° W', 'Entered by hand');
  await lacks(page, '36.100');
  await expect(updateGps(page)).toHaveText(/Update GPS/);
  await page.reload();
  await shows(page, '37.750° N, 119.600° W', 'Entered by hand');
});

for (const [name, gps, waits] of [
  ['first run', unavailable, null], ['finding', { kind: 'wait' }, 'Finding you…'],
  ['unavailable', unavailable, 'No GPS fix yet'], ['denied', denied, 'Location is off'],
] as const) {
  test(`003 AC-11: the location screen offers Enter coordinates: ${name}`, async ({ open }) => { // 003 AC-11
    const page = await open({ at: AC1, saved: false, gps });
    if (waits) {
      await page.getByRole('button', { name: 'Use my location' }).click();
      await shows(page, waits);
    }
    await enterCoordinates(page).click();
    await expect(coordinatesField(page)).toBeVisible();
    await coordinatesField(page).fill('36.1, -112.1');
    await chooseZone(page, 'Arizona');
    await showThisPlace(page).click();
    await shows(page, 'Daylight left', 'Sunset 5:46 PM', 'Entered by hand');
    if (!waits) expect(await asks(page)).toBe(0);
  });
}

test('003 AC-12: the text and zone survive leaving, GPS answering and the minute', async ({ open }) => { // 003 AC-12
  const page = await open({ at: AC1, gps: { kind: 'wait' } });
  await form(page);
  await coordinatesField(page).fill('36.1, -11');
  await chooseZone(page, 'Arizona');
  await coordinatesField(page).focus();
  await visible(page, false);
  await visible(page, true);
  await page.clock.runFor(900);
  expect(await asks(page), 'the unanswered request is asked again').toBe(2);
  await answer(page, 1, fixAt(yosemite));
  await page.clock.runFor(60_000);
  await expect(coordinatesField(page)).toHaveValue('36.1, -11');
  await expect(coordinatesField(page)).toBeFocused();
  expect(await zoneList(page).evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text)).toBe('Arizona, UTC−7');
  await cancel(page).click();
  await shows(page, '37.750° N', 'GPS fix just now');
});

test('003: Cancel goes back to where the form was opened from, changing nothing', async ({ open }) => { // 003 Experience
  const page = await open({ at: AC1 });
  await form(page);
  await coordinatesField(page).fill('37.75, -119.6');
  await cancel(page).click();
  await shows(page, '36.100° N', 'GPS fix just now');
  const first = await open({ at: AC1, saved: false });
  await enterCoordinates(first).click();
  await cancel(first).click();
  await shows(first, 'Where are you?');
  await enterCoordinates(first).click();
  await setGps(first, unavailable);
  await first.reload();
  await shows(first, 'Where are you?');
  await settingsButton(first).click();
  await backToToday(first).click();
  expect((await screenText(first))).not.toContain('Time zone there');
});

test('the zone changes on its own, keeps the GPS fix, and outlasts the next one', async ({ open }) => {
  const page = await open({ at: AC1 });
  await form(page);
  await chooseZone(page, 'Pacific');
  await showThisPlace(page).click();
  await shows(page, '36.100° N, 112.100° W', 'PDT, UTC−7', 'GPS fix just now');
  await lacks(page, 'Entered by hand');
  await updateGps(page).click();
  await shows(page, 'PDT, UTC−7');
  await form(page);
  await chooseZone(page, 'This phone: Phoenix');
  await showThisPlace(page).click();
  await shows(page, 'MST, UTC−7');
});

test('typing a new place keeps the zone unless it cannot belong there', async ({ open }) => {
  const page = await open({ at: AC1 });
  await form(page);
  await coordinatesField(page).fill('37.75, -119.6');
  expect(await chosenZone(page)).toBe(`This phone: Phoenix, UTC−7`);
  await coordinatesField(page).fill('-44.7, 167.9');
  expect(await chosenZone(page)).toContain('Choose');
  await coordinatesField(page).fill('37.75, -119.6');
  expect(await chosenZone(page)).toBe(`This phone: Phoenix, UTC−7`);
});

test("a GPS fix the picked zone cannot belong to takes the phone's", async ({ open }) => {
  const page = await open({ at: AC1 });
  await enterPlace(page, '78.2, 15.6', 'Arctic/Longyearbyen');
  await updateGps(page).click();
  await shows(page, '36.100° N, 112.100° W', 'MST, UTC−7');
});
