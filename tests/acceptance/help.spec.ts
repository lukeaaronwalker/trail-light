// Story 004: Help holds what the screens used to explain, and goes back to where it was opened.
import {
  AC1, backToToday, day, expect, helpButton, lacks, openPlanner, plannerButton, settingsButton, shows, test,
} from './app';

test.describe.configure({ mode: 'parallel' });

test('004 AC-4: the notes are on Help and on no other screen', async ({ open }) => { // 004 AC-4
  const page = await open({ at: AC1 });
  const notes = /flat|horizon\.|Peaks|Outer ring/;
  await shows(page, 'Daylight left');
  await lacks(page, notes);
  await openPlanner(page);
  await lacks(page, notes);
  await backToToday(page).click();
  await settingsButton(page).click();
  await shows(page, 'Version');
  await lacks(page, notes);
  await backToToday(page).click();
  await helpButton(page).click();
  await shows(page, 'Outer ring: day, twilight and night.', 'Inner arc: the moon, from last light or moonrise to moonset, thicker when fuller. Moonlight figures stop at first light.',
    'A flat, sea-level horizon. Peaks and canyon walls hide the sun sooner. Cloud and trees are not counted.');
  await expect(page.getByRole('heading', { name: 'Help' })).toBeFocused();
});

test('004 AC-4: Help goes back to the planner as it was left, or to Today', async ({ open }) => { // 004 AC-4
  const page = await open({ at: AC1 });
  await openPlanner(page);
  await day(page, 'Oct 25').click();
  await helpButton(page).click();
  await plannerButton(page).click();
  await shows(page, 'Sun, Oct 25', 'October 2026');
  await backToToday(page).click();
  await helpButton(page).click();
  await backToToday(page).click();
  await shows(page, 'Daylight left');
});
