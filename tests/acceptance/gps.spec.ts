// Story 003, AC-1 to AC-4: when the app asks GPS, what Update GPS says, and the switch.
import {
  AC1, answer, asks, backToToday, denied, expect, findMe, fixAt, inSettings, kotzebue, lacks,
  openPlanner, settingsButton, setGps, shows, test, unavailable, updateGps, visible, yosemite,
} from './app';

test.describe.configure({ mode: 'parallel' });

const hideAndShow = async (page: Parameters<typeof visible>[0]) => {
  await visible(page, false);
  await visible(page, true);
  await page.clock.runFor(900);
};

test('003 AC-1: opening asks once; returning, the minute and other screens ask nothing', async ({ open }) => { // 003 AC-1
  const page = await open({ at: AC1 });
  await shows(page, 'GPS fix just now');
  expect(await asks(page)).toBe(1);
  await hideAndShow(page);
  await page.clock.runFor(2 * 60_000);
  await openPlanner(page);
  await backToToday(page).click();
  await settingsButton(page).click();
  await backToToday(page).click();
  await hideAndShow(page);
  expect(await asks(page)).toBe(1);
});

test('003 AC-1: after a night asleep the new time and the fix age show, and nothing is asked', async ({ open }) => { // 003 AC-1
  const page = await open({ at: AC1 });
  await shows(page, 'GPS fix just now');
  await visible(page, false);
  await page.clock.setSystemTime(new Date('2026-10-21T08:00:00-07:00'));
  await visible(page, true);
  await page.clock.runFor(900);
  await shows(page, 'Daylight left', '9h 45m', 'Sunset 5:45 PM', 'GPS fix 15h ago');
  expect(await asks(page)).toBe(1);
});

test('003 AC-2: Update GPS asks once, says Finding… and keeps its size and place', async ({ open }) => { // 003 AC-2
  const page = await open({ at: AC1, gps: unavailable });
  await shows(page, 'no new fix');
  await setGps(page, { kind: 'wait' });
  const button = updateGps(page);
  await expect(button).toHaveText(/Update GPS/);
  await expect(button.locator('svg'), 'target icon').toHaveCount(1);
  const box = await button.boundingBox();
  await button.click();
  await expect(button).toHaveText(/Finding…/);
  await shows(page, 'finding you…', 'Sunset 5:46 PM');
  expect(await asks(page)).toBe(2);
  await button.click({ force: true });
  expect(await asks(page), 'a second tap asks nothing').toBe(2);
  expect(await button.boundingBox()).toEqual(box);
  await answer(page, 0, fixAt(yosemite));
  await shows(page, '37.750° N, 119.600° W', 'GPS fix just now');
  await expect(button).toHaveText(/Update GPS/);
  expect(await button.boundingBox()).toEqual(box);
});

for (const [name, gps, ending] of [['unavailable', unavailable, 'no new fix'], ['denied', denied, 'location is off']] as const) {
  test(`003 AC-2: when GPS is ${name} the place stays and the button reads Update GPS`, async ({ open }) => { // 003 AC-2
    const page = await open({ at: AC1 });
    await shows(page, 'GPS fix just now');
    await setGps(page, { kind: 'wait' });
    const box = await updateGps(page).boundingBox();
    await updateGps(page).click();
    await answer(page, 0, gps);
    await shows(page, ending, '36.100° N', 'Sunset 5:46 PM');
    await expect(updateGps(page)).toHaveText(/Update GPS/);
    expect(await updateGps(page).boundingBox()).toEqual(box);
  });
}

test('003 AC-3: a request cut off by leaving is asked once more, and only that answer counts', async ({ open }) => { // 003 AC-3
  const page = await open({ at: AC1, gps: { kind: 'wait' } });
  await shows(page, 'finding you…');
  expect(await asks(page)).toBe(1);
  await hideAndShow(page);
  expect(await asks(page)).toBe(2);
  await answer(page, 0, fixAt(kotzebue));
  await page.clock.runFor(1000);
  await lacks(page, '66.900° N');
  await shows(page, 'finding you…');
  await answer(page, 1, fixAt(yosemite));
  await shows(page, '37.750° N, 119.600° W', 'GPS fix just now');
  await hideAndShow(page);
  expect(await asks(page), 'answered: returning asks nothing').toBe(2);
});

test('003 AC-3: a tapped request is asked again on return with the switch off', async ({ open }) => { // 003 AC-3
  const page = await open({ at: AC1, gps: { kind: 'wait' } });
  await inSettings(page, () => findMe(page).click());
  await page.reload();
  await shows(page, 'Daylight left');
  expect(await asks(page)).toBe(0);
  await updateGps(page).click();
  await hideAndShow(page);
  expect(await asks(page)).toBe(2);
  await answer(page, 1, fixAt(yosemite));
  await shows(page, '37.750° N');
});

test('003 AC-4: the switch is on at first; off, opening shows the saved place and asks nothing', async ({ open }) => { // 003 AC-4
  const page = await open({ at: AC1, fixedAt: '2026-10-20T14:00:00-07:00', gps: unavailable });
  await settingsButton(page).click();
  await expect(findMe(page)).toBeChecked();
  const before = await asks(page);
  await findMe(page).click();
  await expect(findMe(page)).not.toBeChecked();
  await findMe(page).click();
  await findMe(page).click();
  expect(await asks(page), 'changing the switch asks nothing').toBe(before);
  await page.reload();
  await shows(page, '36.100° N, 112.100° W', 'GPS fix 3h ago', 'Daylight left');
  await lacks(page, 'finding you', 'no new fix');
  await page.clock.runFor(2000);
  await hideAndShow(page);
  expect(await asks(page)).toBe(0);
  await updateGps(page).click();
  expect(await asks(page)).toBe(1);
  await settingsButton(page).click();
  await expect(findMe(page)).not.toBeChecked();
});

test('003 AC-4: a request already under way still lands when the switch is turned off', async ({ open }) => { // 003 AC-4
  const page = await open({ at: AC1, gps: { kind: 'wait' } });
  await settingsButton(page).click();
  await findMe(page).click();
  expect(await asks(page)).toBe(1);
  await answer(page, 0, fixAt(yosemite));
  await backToToday(page).click();
  await shows(page, '37.750° N, 119.600° W', 'GPS fix just now');
});
