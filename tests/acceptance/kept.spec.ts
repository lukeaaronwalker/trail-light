// Story 003, AC-13 and AC-14: what is kept on the phone. The reload with the network off is in
// offline.spec.ts.
import {
  AC1, backToToday, enterPlace, expect, findMe, focusChoice, handChoice, lacks, locationLine, openPlanner,
  settingsButton, shows, test, visible,
} from './app';

test.describe.configure({ mode: 'parallel' });

for (const [name, storage] of [['throws', { brokenStorage: true }], ['is full', { fullStorage: true, saved: false }]] as const) {
  test(`003 AC-13: with storage that ${name}, all four still work until the app is closed`, async ({ open }) => { // 003 AC-13
    const page = await open({ at: AC1, ...storage });
    await enterPlace(page, '37.75, -119.6', 'Pacific');
    await expect(locationLine(page)).toHaveText(/can't be saved on this phone\s*$/);
    await settingsButton(page).click();
    await findMe(page).click();
    await handChoice(page, 'Left').check();
    await focusChoice(page, 'Full dark').check();
    await backToToday(page).click();
    await openPlanner(page);
    await backToToday(page).click();
    await visible(page, false);
    await visible(page, true);
    await shows(page, '37.750° N, 119.600° W', 'Entered by hand', 'Full dark in');
    await settingsButton(page).click();
    await expect(findMe(page)).not.toBeChecked();
    await expect(handChoice(page, 'Left')).toBeChecked();
    await expect(focusChoice(page, 'Full dark')).toBeChecked();
  });
}

test('003 AC-14: a fix saved by the previous version shows as a GPS fix with its age', async ({ open }) => { // 003 AC-14
  // The seeded fix is story 001's stored form, which says nothing about GPS or hand.
  const page = await open({ at: AC1, fixedAt: '2026-10-20T14:00:00-07:00', gps: { kind: 'wait' } });
  await shows(page, '36.100° N, 112.100° W', 'GPS fix 3h ago');
  await lacks(page, 'Entered by hand');
});
