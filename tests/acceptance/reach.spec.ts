// Story 003, AC-15 and AC-16: one bar of actions at the bottom, mirrored by hand, always reachable.
import {
  AC1, arrow, backToToday, cancel, coordinatesField, cssColor, dial, enterCoordinates, expect, handChoice, helpButton, inSettings,
  locationLine, openPlanner, plannerButton, settingsButton, shows, showThisPlace, test, unavailable, updateGps,
  chooseAppearance, type Phone,
} from './app';
import type { Locator, Page } from '@playwright/test';

test.describe.configure({ mode: 'parallel' });

type Hand = 'Left' | 'Right';
type Screen = 'today' | 'planner' | 'settings' | 'form' | 'location' | 'help';

/** Each screen's bar, from the thumb's edge inward. The planner's arrows keep previous left of next. */
function bar(page: Page, screen: Screen, hand: Hand): Locator[] {
  const arrows = [arrow(page, 'previous'), arrow(page, 'next')];
  switch (screen) {
    case 'today': return [updateGps(page), plannerButton(page), settingsButton(page)];
    case 'planner': return [...(hand === 'Right' ? arrows.reverse() : arrows), backToToday(page)];
    case 'settings': return [backToToday(page)];
    case 'form': return [showThisPlace(page), cancel(page)];
    case 'help': return [backToToday(page)];
    case 'location': return [enterCoordinates(page), settingsButton(page)];
  }
}

async function go(page: Page, screen: Screen) {
  if (screen === 'planner') await openPlanner(page);
  if (screen === 'settings') await settingsButton(page).click();
  if (screen === 'help') await helpButton(page).click();
  if (screen === 'form') await locationLine(page).click();
  if (screen !== 'today' && screen !== 'location') await shows(page, { planner: 'Morning Evening Daylight', settings: 'Settings', help: 'Reading the dial', form: 'Time zone there' }[screen]);
}

/** A phone on `screen`, with the hand chosen through Settings. */
async function on(open: (p: Phone) => Promise<Page>, screen: Screen, hand: Hand, phone: Partial<Phone> = {}) {
  const page = await open({ at: AC1, ...(screen === 'location' ? { saved: false } : {}), ...phone });
  if (hand === 'Left') await inSettings(page, () => handChoice(page, 'Left').check());
  await go(page, screen);
  return page;
}

async function inOrder(page: Page, screen: Screen, hand: Hand) {
  const buttons = bar(page, screen, hand);
  const boxes = [];
  for (const button of buttons) {
    await expect(button).toBeVisible();
    boxes.push((await button.boundingBox())!);
  }
  const { width, height } = page.viewportSize()!;
  const edge = hand === 'Right' ? width - (boxes[0]!.x + boxes[0]!.width) : boxes[0]!.x;
  expect(edge, `the first button is by the ${hand} edge`).toBeLessThan(40);
  for (const [i, box] of boxes.entries()) {
    expect(height - (box.y + box.height), `button ${i} is at the bottom`).toBeLessThan(40);
    if (i > 0) {
      const inward = hand === 'Right' ? boxes[i - 1]!.x - (box.x + box.width) : box.x - (boxes[i - 1]!.x + boxes[i - 1]!.width);
      expect(inward, `button ${i} is inward of button ${i - 1}`).toBeGreaterThanOrEqual(0);
    }
  }
}

const SCREENS: Screen[] = ['today', 'planner', 'settings', 'form', 'location', 'help'];

for (const screen of SCREENS) {
  for (const hand of ['Right', 'Left'] as const) {
    test(`003 AC-15: ${screen}, ${hand}: the bar's buttons from the thumb's edge`, async ({ open }) => { // 003 AC-15
      const page = await on(open, screen, hand);
      await inOrder(page, screen, hand);
    });
  }
}

test('003 AC-15: Right at first; a choice moves the bar at once', async ({ open }) => { // 003 AC-15
  const page = await open({ at: AC1 });
  await settingsButton(page).click();
  await shows(page, 'Handedness: which thumb the buttons sit by');
  await expect(handChoice(page, 'Right')).toBeChecked();
  await inOrder(page, 'settings', 'Right');
  await handChoice(page, 'Left').check();
  await inOrder(page, 'settings', 'Left');
  await handChoice(page, 'Right').check();
  await inOrder(page, 'settings', 'Right');
});

test('003 AC-15: the location screen has its way on at full width above the bar', async ({ open }) => { // 003 AC-15
  const page = await open({ at: AC1, saved: false, gps: unavailable });
  for (const name of ['Use my location', 'Try again']) {
    const main = page.getByRole('button', { name });
    const box = (await main.boundingBox())!;
    const below = (await enterCoordinates(page).boundingBox())!;
    expect(box.width).toBeGreaterThan(390 * 0.8);
    expect(box.y + box.height).toBeLessThanOrEqual(below.y);
    await expect(main).toHaveCSS('background-color', cssColor('0F1B24'));
    if (name === 'Use my location') {
      await expect(main.locator('svg'), 'target icon').toHaveCount(1);
      await main.click();
    }
  }
});

for (const [mode, fill] of [['Light', '0F1B24'], ['Dark', '1A2A36']] as const) {
  test(`003 AC-15: ${mode}: the main action of each screen is filled`, async ({ open }) => { // 003 AC-15
    const page = await open({ at: AC1 });
    const filled = async (button: Locator, is: boolean) => {
      if (!is) return expect(button).not.toHaveCSS('background-color', cssColor(fill));
      await expect(button).toHaveCSS('background-color', cssColor(fill));
      if (mode === 'Dark') await expect(button).toHaveCSS('border-top-color', cssColor('D5DEE5'));
    };
    await settingsButton(page).click();
    await chooseAppearance(page, mode);
    await filled(backToToday(page), true);
    await backToToday(page).click();
    await filled(updateGps(page), true);
    await filled(plannerButton(page), false);
    await openPlanner(page);
    await filled(backToToday(page), false);
    await backToToday(page).click();
    await locationLine(page).click();
    await filled(showThisPlace(page), true);
    await filled(cancel(page), false);
  });
}

test("003 AC-15: with the clock outside the covered years the planner's bar has only Today", async ({ open }) => { // 003 AC-15
  const page = await open({ at: '2100-03-01T12:00:00Z' });
  await plannerButton(page).click();
  await expect(backToToday(page)).toBeVisible();
  await expect(helpButton(page)).toBeVisible(); // 004 AC-4
  await expect(arrow(page, 'previous')).toBeHidden();
  await expect(arrow(page, 'next')).toBeHidden();
  const { width, height } = page.viewportSize()!;
  const box = (await backToToday(page).boundingBox())!;
  expect(height - (box.y + box.height), 'Today is in the bar').toBeLessThan(40);
  expect(width - (box.x + box.width)).toBeGreaterThanOrEqual(0);
});

test('003 AC-15: on its side with Left the dial is on the right and the rest on the left', async ({ open }) => { // 003 AC-15
  const page = await on(open, 'today', 'Left', { viewport: { width: 844, height: 390 } });
  const d = await dial(page);
  const left = d.point(90, 147)[0];
  const times = (await page.locator('table, ul').boundingBox())!;
  expect(times.x + times.width, 'times left of the dial').toBeLessThan(left);
  for (const button of bar(page, 'today', 'Left')) {
    const box = (await button.boundingBox())!;
    expect(box.x + box.width, 'bar left of the dial').toBeLessThan(left);
  }
});

/** Scrolls the page and every scrolling box in it to `part` of the way down. */
const scrollAll = (page: Page, part: number) => page.evaluate((part) => {
  for (const el of [document.scrollingElement!, ...document.querySelectorAll('*')]) {
    if (el.scrollHeight > el.clientHeight + 1) el.scrollTop = (el.scrollHeight - el.clientHeight) * part;
  }
}, part);

/** Bar buttons that are cut, small, away from the bottom or covered. */
async function barFaults(page: Page, buttons: Locator[]) {
  const faults: string[] = [];
  const { width, height } = page.viewportSize()!;
  for (const [i, button] of buttons.entries()) {
    const box = (await button.boundingBox())!;
    if (box.x < -0.5 || box.y < -0.5 || box.x + box.width > width + 0.5 || box.y + box.height > height + 0.5) faults.push(`button ${i} is cut`);
    if (box.width < 43.9 || box.height < 43.9) faults.push(`button ${i} is ${box.width} × ${box.height}`);
    if (height - (box.y + box.height) >= 40) faults.push(`button ${i} ends ${height - box.y - box.height} above the bottom`);
    const onTop = await button.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    if (!onTop) faults.push(`button ${i} is covered`);
  }
  return faults;
}

/** Text and controls that something else covers, or that stay off the screen, once scrolled to the end. */
const behind = (page: Page) => page.evaluate(() => {
  const bad: string[] = [];
  const check = (el: Element, r: DOMRect, what: string) => {
    if (r.width <= 1 || r.height <= 1) return;
    if (r.bottom > innerHeight + 0.5) return bad.push(`${what} is below the screen`);
    if (r.bottom < r.height) return; // scrolled past the top
    const hit = document.elementFromPoint(r.x + r.width / 2, r.bottom - 2);
    if (hit?.matches('input[type=date]')) return; // the month title is under its picker
    if (hit instanceof SVGElement && !hit.closest('button')) return; // the dial's words lie on its drawing
    if (hit && !el.contains(hit) && !hit.contains(el) && !hit.closest('label')?.contains(el)) bad.push(`${what} is covered`);
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement!;
    // The dial's words are drawn over one another's boxes by design.
    if (!node.textContent!.trim() || el.closest('title, desc, svg, option, select')) continue;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.getBoundingClientRect().width <= 1) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    check(el, range.getBoundingClientRect(), `"${node.textContent!.trim()}"`);
  }
  for (const el of document.querySelectorAll('button, input, select')) {
    if (el.checkVisibility({ visibilityProperty: true })) check(el, el.getBoundingClientRect(), el.outerHTML.slice(0, 60));
  }
  return bad;
});

/** Controls that are covered or off screen when they get focus. */
const focusedBehind = (page: Page) => page.evaluate(() => {
  const bad: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('button, input, select')) {
    if (!el.checkVisibility({ visibilityProperty: true }) || (el as HTMLButtonElement).disabled) continue;
    window.scrollTo(0, 0);
    el.focus();
    if (document.activeElement !== el) continue;
    const seen = el.getBoundingClientRect().width > 1 ? el : el.closest('label') ?? el;
    const r = seen.getBoundingClientRect();
    if (r.width <= 1) continue;
    const hit = document.elementFromPoint(r.x + r.width / 2, r.bottom - 2);
    if (!hit || (!seen.contains(hit) && !hit.contains(seen))) bad.push(el.outerHTML.slice(0, 60));
  }
  return bad;
});

const SIZES = [[390, 844], [375, 667], [320, 568], [844, 390], [568, 320]] as const;
for (const [width, height] of SIZES) {
  for (const hand of ['Right', 'Left'] as const) {
    test(`003 AC-16: ${width} × ${height}, ${hand}: the bar is whole and nothing hides behind it`, async ({ open }) => { // 003 AC-16
      test.slow(); // five screens
      for (const screen of SCREENS) {
        const page = await on(open, screen, hand, { viewport: { width, height } });
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const buttons = bar(page, screen, hand);
        await expect(buttons[0]!).toBeVisible();
        for (const part of [0, 0.5, 1]) {
          await scrollAll(page, part);
          expect.soft(await barFaults(page, buttons), `${screen}, scrolled ${part}`).toEqual([]);
        }
        expect.soft(await behind(page), `${screen}, at the end`).toEqual([]);
        expect.soft(await focusedBehind(page), `${screen}, focused`).toEqual([]);
      }
    });
  }
}

test('003 AC-16: the bar stays whole after the form refuses and takes focus', async ({ open }) => { // 003 AC-16
  const page = await open({ at: AC1, saved: false, viewport: { width: 320, height: 568 } });
  await enterCoordinates(page).click();
  await showThisPlace(page).click();
  await shows(page, 'Choose the time zone there.');
  await expect(coordinatesField(page)).toBeFocused();
  expect(await barFaults(page, bar(page, 'form', 'Right'))).toEqual([]);
});
