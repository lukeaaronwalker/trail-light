// Story 002, AC-20 to AC-22: the four appearances, the sun's turn and readability.
import type { Page } from '@playwright/test';
import {
  enterCoordinates,
  AC1, appearance, asks, backToToday, chooseAppearance, day, dial, expect, helpButton, hex, hours, looks, openPlanner, plannerButton,
  pixels, same, settingsButton, shows, test, unavailable, utqiagvik, visible, type Rgb,
  grandCanyon, yosemite, fiordland, group, coordinatesField, locationLine, showThisPlace, type Spot,
} from './app';

test.describe.configure({ mode: 'parallel' });

const radio = (page: Page, name: string) => page.getByRole('radio', { name: new RegExp(`^${name}`) });

test('AC-20: four choices, Time of day at first; a choice applies everywhere at once and is kept', async ({ open }) => { // AC-20
  const page = await open({ at: AC1, scheme: 'light' });
  await settingsButton(page).click();
  await expect(group(page, /Appearance/).getByRole('radio')).toHaveCount(4);
  await expect(radio(page, 'Time of day')).toBeChecked();
  await looks(page, 'light');
  await chooseAppearance(page, 'Dark');
  await looks(page, 'dark');
  await backToToday(page).click();
  await looks(page, 'dark');
  await openPlanner(page);
  await looks(page, 'dark');

  const again = await page.context().newPage();
  await again.goto('./');
  await looks(again, 'dark');
  await settingsButton(again).click();
  await expect(radio(again, 'Dark')).toBeChecked();
  await chooseAppearance(again, 'Light');
  await looks(again, 'light');
  await again.emulateMedia({ colorScheme: 'dark' });
  await looks(again, 'light');
  await again.clock.fastForward('03:00:00'); // past sunset
  await looks(again, 'light');
});

test('AC-20: System follows the phone, also while the app is open', async ({ open }) => { // AC-20
  const page = await open({ at: AC1, scheme: 'dark' });
  await looks(page, 'light'); // Time of day: the sun is up
  await settingsButton(page).click();
  await chooseAppearance(page, 'System');
  await looks(page, 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await looks(page, 'light');
  await backToToday(page).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await looks(page, 'dark');
  await openPlanner(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await looks(page, 'light');
});

test('AC-21: left open, the app turns at sunset and at sunrise', async ({ open }) => { // AC-21
  const page = await open({ at: '2026-10-20T17:40:00-07:00', scheme: 'light' });
  await page.clock.runFor(4 * 60_000);
  await looks(page, 'light'); // 17:44
  await page.clock.runFor(4 * 60_000);
  await looks(page, 'dark'); // 17:48
  await page.clock.fastForward('12:52:00');
  await looks(page, 'dark'); // 06:40
  await page.clock.runFor(4 * 60_000);
  await looks(page, 'light'); // 06:44
});

test('AC-21: it also turns while Settings is showing', async ({ open }) => { // AC-21
  const page = await open({ at: '2026-10-20T17:44:00-07:00', scheme: 'light' });
  await settingsButton(page).click();
  await looks(page, 'light');
  await page.clock.runFor(4 * 60_000);
  await looks(page, 'dark');
  await expect(radio(page, 'Time of day')).toBeChecked();
});

test('AC-21: woken after sunset, it is dark at once', async ({ open }) => { // AC-21
  const page = await open({ at: AC1, scheme: 'light' });
  await looks(page, 'light');
  await visible(page, false);
  await page.clock.setSystemTime(new Date('2026-10-20T21:00:00-07:00'));
  await visible(page, true);
  await page.clock.runFor(900);
  await looks(page, 'dark');
});

test('AC-21: polar day is light at midnight', async ({ open }) => { // AC-21
  const page = await open({ spot: utqiagvik, at: '2026-06-21T00:00:00-08:00', scheme: 'dark' });
  await shows(page, 'Sun is up');
  await looks(page, 'light');
});

test('AC-21: polar night is dark at noon', async ({ open }) => { // AC-21
  const page = await open({ spot: utqiagvik, at: '2026-12-21T12:00:00-09:00', scheme: 'light' });
  await shows(page, 'Sun is down');
  await looks(page, 'dark');
});

for (const scheme of ['light', 'dark'] as const) {
  test(`AC-21: with no location it follows a ${scheme} phone, and its changes`, async ({ open }) => { // AC-21
    const page = await open({ at: scheme === 'dark' ? AC1 : '2026-10-20T23:00:00-07:00', saved: false, scheme });
    await shows(page, 'Where are you?');
    expect(await asks(page)).toBe(0);
    await looks(page, scheme);
    const other = scheme === 'dark' ? 'light' : 'dark';
    await page.emulateMedia({ colorScheme: other });
    await looks(page, other);
  });
}

// --- AC-22 ---

/** Every visible piece of text that is under 14 px or under 7:1 against what is behind it. */
const unreadable = (page: Page) => page.evaluate(() => {
  const rgba = (c: string) => { const n = (c.match(/[\d.]+/g) ?? []).map(Number); return { c: n.slice(0, 3), a: n[3] ?? 1 }; };
  const over = (top: number[], a: number, under: number[]) => top.map((v, i) => v * a + under[i]! * (1 - a));
  const behind = (el: Element | null): number[] => {
    if (!el) return [255, 255, 255];
    const { c, a } = rgba(getComputedStyle(el).backgroundColor);
    return a === 1 ? c : over(c, a, behind(el.parentElement));
  };
  const lum = (c: number[]) => {
    const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const bad: string[] = [];
  let seen = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement!;
    const text = node.textContent!.trim();
    if (!text || el.closest('title, desc, script, style')) continue;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) continue; // visually hidden, for screen readers
    let clipped = false;
    let opacity = 1;
    for (let e: Element | null = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (e.getBoundingClientRect().width <= 1 && s.overflow !== 'visible') clipped = true;
      opacity *= Number(s.opacity);
    }
    if (clipped) continue;
    seen += 1;
    const style = getComputedStyle(el);
    const svg = el instanceof SVGElement;
    const size = parseFloat(style.fontSize) * (svg ? (el as unknown as SVGGraphicsElement).getScreenCTM()!.a : 1);
    const ink = rgba(svg ? style.fill : style.color);
    const bg = behind(el);
    const fg = over(ink.c, ink.a * opacity, bg);
    const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    const contrast = (hi! + 0.05) / (lo! + 0.05);
    if (size < 13.95 || contrast < 7) bad.push(`"${text}" ${size.toFixed(1)}px ${contrast.toFixed(2)}:1`);
  }
  if (seen === 0) bad.push('no text found');
  return bad;
});

for (const mode of ['Light', 'Dark'] as const) {
  test(`AC-22: ${mode}: all text on every screen is at least 14 px at 7:1`, async ({ open }) => { // AC-22
    const page = await open({ at: AC1 });
    const check = async (screen: string) => expect.soft(await unreadable(page), screen).toEqual([]);
    await settingsButton(page).click();
    await chooseAppearance(page, mode);
    await check('settings');
    await backToToday(page).click();
    await check('today, by day');
    await openPlanner(page);
    await check('planner');
    await helpButton(page).click();
    await check('help');
    await plannerButton(page).click();
    await backToToday(page).click();
    await page.clock.setSystemTime(new Date('2026-10-20T21:30:00-07:00'));
    await visible(page, true);
    await page.clock.runFor(900);
    await shows(page, 'Sunrise in');
    await check('today, after dark');
  });

  test(`AC-22: ${mode}: the first-run and failed screens are as readable`, async ({ open }) => { // AC-22
    const page = await open({ at: AC1, saved: false, gps: unavailable, scheme: mode === 'Light' ? 'light' : 'dark' });
    await shows(page, 'Where are you?');
    expect.soft(await unreadable(page), 'first run').toEqual([]);
    await page.getByRole('button', { name: 'Use my location' }).click();
    await shows(page, 'No GPS fix yet');
    expect.soft(await unreadable(page), 'failed').toEqual([]);
  });

  test(`AC-22: ${mode}: the old-fix tag is as readable`, async ({ open }) => { // AC-22
    const page = await open({ at: AC1, gps: unavailable, fixedAt: '2026-10-17T17:00:00-07:00' });
    await settingsButton(page).click();
    await chooseAppearance(page, mode);
    await backToToday(page).click();
    await shows(page, 'Old GPS fix');
    expect.soft(await unreadable(page), 'today').toEqual([]);
    await openPlanner(page);
    expect.soft(await unreadable(page), 'planner').toEqual([]);
  });

  test(`003 AC-16: ${mode}: Enter coordinates and its messages are as readable`, async ({ open }) => { // 003 AC-16
    const page = await open({ at: AC1, saved: false });
    await settingsButton(page).click();
    await chooseAppearance(page, mode);
    await backToToday(page).click();
    await enterCoordinates(page).click();
    await coordinatesField(page).fill('36.1, -112.1');
    await shows(page, 'Reads as');
    expect.soft(await unreadable(page), 'the form').toEqual([]);
    await coordinatesField(page).fill('Grand Canyon');
    await showThisPlace(page).click();
    await shows(page, 'Enter latitude and longitude', 'Choose the time zone there.');
    expect.soft(await unreadable(page), 'refused').toEqual([]);
  });
}

const ratio = (a: Rgb, b: Rgb) => {
  const lum = (c: Rgb) => {
    const [r, g, bl] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const BG = { Light: hex('F3F6F8'), Dark: hex('05090D') };
const TO_COME = { Light: hex('FFFFFF'), Dark: hex('C9D4DB') };

/** Across the moon arc at the middle of its part to come: the radial extent of what stands out at 3:1. */
async function moonMark(page: Page, mode: 'Light' | 'Dark', from: number, to: number) {
  const d = await dial(page);
  const angles = Array.from({ length: (to - from) * 4 + 1 }, (_, i) => from + i / 4);
  const along = await d.colors(angles.map((a) => [a, 97]));
  const painted = angles.filter((_, i) => same(along[i]!, TO_COME[mode], 3));
  expect(painted.length, 'the moonlight to come is painted').toBeGreaterThan(0);
  const middle = painted[Math.floor(painted.length / 2)]!;
  const step = 1 / 3 / d.unit;
  const radii = Array.from({ length: Math.ceil(24 / step) }, (_, i) => 85 + i * step);
  const across = await d.colors(radii.map((r) => [middle, r]));
  const strong = radii.filter((_, i) => ratio(across[i]!, BG[mode]) >= 3);
  const width = strong.length ? (strong.at(-1)! - strong[0]!) * d.unit + 1 / 3 : 0;
  return { strong: strong.length, width };
}

for (const mode of ['Light', 'Dark'] as const) {
  test(`AC-22: ${mode}: the hand and the moonlight to come stand out at 3:1`, async ({ open }) => { // AC-22
    const page = await open({ at: AC1, scale: 3 });
    await settingsButton(page).click();
    await chooseAppearance(page, mode);
    await backToToday(page).click();
    await shows(page, 'Daylight left');
    const d = await dial(page);
    const hand = hours(17);
    const [inside, outer, bg, over, beside, otherSide] = await d.colors(
      [[hand, 88], [hand, 134], [hand + 6, 88], [hand, 124], [hand - 2.5, 124], [hand + 2.5, 124]]);
    expect.soft(ratio(inside!, bg!), 'hand inside the ring').toBeGreaterThanOrEqual(3);
    expect.soft(Math.max(ratio(outer!, beside!), ratio(outer!, otherSide!)), 'hand at its outer end').toBeGreaterThanOrEqual(3);
    expect.soft(Math.max(ratio(over!, beside!), ratio(over!, otherSide!)), 'hand across the ring').toBeGreaterThanOrEqual(3);
    const moon = await moonMark(page, mode, 278, 340);
    expect.soft(moon.strong, 'moon arc at 3:1').toBeGreaterThan(0);
  });

  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    test(`AC-22: ${mode}: a 1% moon's arc is at least 5 px wide at ${viewport.width}`, async ({ open }) => { // AC-22
      // Grand Canyon, 2027-05-06: a day-and-a-bit old moon, 1% lit, up for a short while after dusk.
      const page = await open({ at: '2027-05-06T17:00:00-07:00', scale: 3, viewport });
      await settingsButton(page).click();
      await chooseAppearance(page, mode);
      await backToToday(page).click();
      await shows(page, '1% lit');
      const moon = await moonMark(page, mode, 270, 350);
      // Rounded only to drop floating-point dust from adding up thirds of a pixel.
      expect(Math.round(moon.width * 1000) / 1000, 'width in px').toBeGreaterThanOrEqual(5);
    });
  }
}

/**
 * The closest, in CSS px, that some words of the dial come to a painted mark. The words are found by
 * hiding them and seeing which pixels change; the marks are pixels of the given colors, in the band of
 * radii (box units) asked for. Light appearance.
 */
async function clearance(page: Page, words: 'center' | 'rim', colors: Rgb[], band: [number, number], near?: number) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const d = await dial(page);
  const center = d.point(0, 0);
  const normal = (await page.screenshot()).toString('base64');
  const hidden = await page.evaluate(({ center, unit, words }) => {
    const found: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
    for (const node of nodes) {
      const el = node.parentElement!;
      if (!node.textContent!.trim() || el.closest('title, desc')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (r.width <= 1) continue;
      const out = Math.hypot(r.x + r.width / 2 - center[0], r.y + r.height / 2 - center[1]) / unit;
      if (words === 'center' ? out < 90 : out > 140 && out < 200) {
        found.push(node.textContent!.trim());
        el.style.setProperty('color', 'transparent', 'important');
        el.style.setProperty('fill', 'transparent', 'important');
      }
    }
    return found;
  }, { center, unit: d.unit, words });
  const without = (await page.screenshot()).toString('base64');
  const gap = await page.evaluate(async ({ normal, without, center, unit, colors, band, near }) => {
    const read = async (png: string) => {
      const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = new OffscreenCanvas(image.width, image.height);
      const g = canvas.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(image, 0, 0);
      return { data: g.getImageData(0, 0, image.width, image.height).data, width: image.width, height: image.height };
    };
    const a = await read(normal);
    const b = await read(without);
    const scale = a.width / window.innerWidth;
    const ink: [number, number][] = [];
    const marks: [number, number][] = [];
    const reach = 200 * unit * scale;
    for (let y = Math.max(0, Math.floor(center[1] * scale - reach)); y < Math.min(a.height, center[1] * scale + reach); y++) {
      for (let x = Math.max(0, Math.floor(center[0] * scale - reach)); x < Math.min(a.width, center[0] * scale + reach); x++) {
        const i = (y * a.width + x) * 4;
        if ([0, 1, 2].some((c) => Math.abs(a.data[i + c]! - b.data[i + c]!) > 60)) ink.push([x, y]);
        const dx = x / scale - center[0];
        const dy = y / scale - center[1];
        const radius = Math.hypot(dx, dy) / unit;
        if (radius < band[0] || radius > band[1]) continue;
        if (near !== undefined) {
          const degrees = (Math.atan2(-dx, dy) * 180) / Math.PI;
          if (Math.abs(((degrees - near + 540) % 360) - 180) > 8) continue;
        }
        if (colors.some((color) => color.every((v, c) => Math.abs(b.data[i + c]! - v) <= 3))) marks.push([x, y]);
      }
    }
    let least = Infinity;
    for (const [x, y] of ink) for (const [u, v] of marks) {
      const far = (x - u) ** 2 + (y - v) ** 2;
      if (far < least) least = far;
    }
    return { ink: ink.length, marks: marks.length, px: Math.sqrt(least) / scale };
  }, { normal, without, center, unit: d.unit, colors, band, near });
  await page.evaluate(() => {
    for (const el of document.querySelectorAll<HTMLElement>('[style*=transparent]')) {
      el.style.removeProperty('color');
      el.style.removeProperty('fill');
    }
  });
  expect(hidden.length, `${words} words found`).toBeGreaterThan(0);
  expect(gap.ink, `${words} words painted`).toBeGreaterThan(0);
  expect(gap.marks, 'marks painted').toBeGreaterThan(0);
  return { px: gap.px, words: hidden.join(' ') };
}

const INK = hex('0F1B24'); // the hand, and the outline of the moonlight to come
const MARKS = [INK, hex('FFFFFF'), hex('B4C0C9')];

// Degrees of the hand: elapsed hours after the start of the next date, 15° each.
const CROWDED: [string, Spot, string, number][] = [
  ['AC-1', grandCanyon, AC1, hours(17)],
  ['just after sunset in December', grandCanyon, '2026-12-24T17:20:00-07:00', hours(17, 20)],
  ['before sunset on the change night', yosemite, '2026-10-31T17:00:00-07:00', hours(17)],
  ['in the small hours of the change night', yosemite, '2026-11-01T08:30:00Z', hours(1, 30)],
];
for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 844, height: 390 }, { width: 667, height: 375 }]) {
  for (const [name, spot, at, degrees] of CROWDED) {
    test(`AC-22: at ${viewport.width}, ${name}: the dial's words are clear of the arc and hand`, async ({ open }) => { // AC-22
      const page = await open({ spot, at, viewport, scale: 3 });
      await settingsButton(page).click();
      await chooseAppearance(page, 'Light');
      await backToToday(page).click();
      await looks(page, 'light');
      // Inside 108 units is the hand and the moon arc; the ring starts at 110.
      const center = await clearance(page, 'center', MARKS, [80, 108]);
      expect.soft(center.px, `px from "${center.words}" to the arc or hand`).toBeGreaterThanOrEqual(4);
      const rim = await clearance(page, 'rim', [INK], [112, 165], degrees);
      expect.soft(rim.px, `px from the hand to "${rim.words}"`).toBeGreaterThanOrEqual(1);
    });
  }
}

/** What reaches past the screen's edges, or needs a scroll. */
const overflow = (page: Page) => page.evaluate(() => {
  const bad: string[] = [];
  const { innerWidth: w, innerHeight: h } = window;
  const root = document.scrollingElement!;
  if (root.scrollWidth > w) bad.push(`page is ${root.scrollWidth} wide in ${w}`);
  if (root.scrollHeight > h) bad.push(`page is ${root.scrollHeight} tall in ${h}`);
  for (const el of document.body.querySelectorAll('*')) {
    if (el instanceof SVGElement || el.getBoundingClientRect().width <= 1) continue;
    const s = getComputedStyle(el);
    if (/auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1) bad.push(`${el.tagName} scrolls down`);
    if (s.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1 && !(el instanceof HTMLInputElement)) {
      bad.push(`${el.tagName} "${el.textContent!.trim().slice(0, 40)}" is cut off or scrolls sideways`);
    }
  }
  return bad;
});

/** Text, buttons and drawings not wholly on screen; with `below` false only the sides count. */
const offScreen = (page: Page, below = true) => page.evaluate((below) => {
  const bad: string[] = [];
  const inside = (r: DOMRect, what: string) => {
    if (r.width <= 1 || r.height <= 1) return;
    if (r.left < -0.5 || r.right > innerWidth + 0.5 || (below && (r.top < -0.5 || r.bottom > innerHeight + 0.5))) {
      bad.push(`${what} at ${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)}`);
    }
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement!;
    if (!node.textContent!.trim() || el.closest('title, desc')) continue;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (el.getBoundingClientRect().width <= 1) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    inside(range.getBoundingClientRect(), `"${node.textContent!.trim()}"`);
  }
  for (const el of document.querySelectorAll('button, input[type=radio], svg')) {
    if (el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      inside(el.getBoundingClientRect(), el.tagName + (el.getAttribute('aria-label') ?? ''));
    }
  }
  return bad;
}, below);

async function fits(page: Page, screen: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  expect.soft([...await overflow(page), ...await offScreen(page)], screen).toEqual([]);
}

test('AC-22: at 390 × 844 Today and the planner fit without scrolling', async ({ open }) => { // AC-22
  for (const at of [AC1, '2026-10-20T21:30:00-07:00']) {
    const page = await open({ at });
    await shows(page, 'Update GPS');
    await fits(page, `today at ${at}`);
    await openPlanner(page);
    await fits(page, 'planner');
  }
});

test('AC-22: at 375 × 667 the dial and moon row fit', async ({ open }) => { // AC-22
  const page = await open({ at: AC1, viewport: { width: 375, height: 667 } });
  await shows(page, 'Up 2:55 PM to 1:53 AM');
  const d = await dial(page);
  expect(d.point(0, 147)[1], 'bottom of the dial').toBeLessThanOrEqual(667);
  expect(d.point(180, 147)[1], 'top of the dial').toBeGreaterThanOrEqual(0);
  for (const text of ['7h 4', 'Waxing gibbous', 'Up 2:5']) {
    const box = (await page.getByText(text).first().boundingBox())!;
    expect.soft(box.y + box.height, text).toBeLessThanOrEqual(667);
  }
});

test('AC-22: at 320 wide nothing is cut off or scrolls sideways', async ({ open }) => { // AC-22
  const narrow = { width: 320, height: 568 };
  const check = async (page: Page, screen: string) => {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const bad = [...(await overflow(page)).filter((b) => !/ tall in | scrolls down/.test(b)), ...await offScreen(page, false)];
    expect.soft(bad, screen).toEqual([]);
  };
  for (const at of [AC1, '2026-10-20T21:30:00-07:00', '2026-11-01T01:30:00-07:00']) {
    const page = await open({ at, viewport: narrow });
    await shows(page, 'Update GPS');
    await check(page, `today at ${at}`);
    await openPlanner(page);
    await check(page, `planner on opening at ${at}`);
    await day(page, 'Oct 25').or(day(page, 'Nov 25')).first().click();
    await check(page, `planner at ${at}`);
    await backToToday(page).click();
    await settingsButton(page).click();
    await check(page, 'settings');
  }
  const first = await open({ at: AC1, viewport: narrow, saved: false, gps: unavailable });
  await check(first, 'first run');
  await first.getByRole('button', { name: 'Use my location' }).click();
  await shows(first, 'No GPS fix yet');
  await check(first, 'failed');
  await expect(plannerButton(first)).toHaveCount(0);
});

test('003 AC-16: at 320 wide Enter coordinates is not cut off or scrolled sideways', async ({ open }) => { // 003 AC-16
  const page = await open({ at: AC1, saved: false, viewport: { width: 320, height: 568 } });
  await enterCoordinates(page).click();
  await showThisPlace(page).click();
  await shows(page, 'Choose the time zone there.');
  const bad = [...(await overflow(page)).filter((b) => !/ tall in | scrolls down/.test(b)), ...await offScreen(page, false)];
  expect(bad).toEqual([]);
});

test('AC-22: in dark every shade of the night stands out', async ({ open }) => { // AC-22
  const page = await open({ at: AC1 });
  await settingsButton(page).click();
  await chooseAppearance(page, 'Dark');
  await backToToday(page).click();
  await looks(page, 'dark');
  const d = await dial(page);
  // Dusk at Grand Canyon that evening: 17:46, 18:12, 18:42 and 19:11. The last point is off the ring.
  const [civil, nautical, astronomical, dark, bg] = await d.colors(
    [[hours(17, 59), 124], [hours(18, 27), 124], [hours(18, 57), 124], [hours(22), 124], [hours(22), 165]]);
  const shades = [civil!, nautical!, astronomical!, dark!];
  for (const [i, shade] of shades.entries()) {
    expect.soft(ratio(shade, bg!), `shade ${i} on the background`).toBeGreaterThanOrEqual(2);
    if (i > 0) expect.soft(ratio(shades[i - 1]!, shade), `shade ${i - 1} beside ${i}`).toBeGreaterThanOrEqual(1.5);
  }
});

for (const [width, height, whole] of [[844, 390, true], [844, 340, false], [667, 375, false], [568, 320, false]] as const) {
  test(`AC-27: on its side at ${width} × ${height} the times are beside the dial`, async ({ open }) => { // AC-27
    for (const at of [AC1, '2026-10-20T21:30:00-07:00', '2026-11-01T01:30:00-07:00']) {
      const page = await open({ at, viewport: { width, height } });
      await shows(page, 'Update GPS');
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const all = [...await overflow(page), ...await offScreen(page, whole)];
      expect.soft(whole ? all : all.filter((b) => !/ tall in /.test(b)), at).toEqual([]);

      const before = await dial(page);
      const times = (await page.locator('table, ul').boundingBox())!;
      const [right] = before.point(270, 147);
      expect.soft(times.x, 'the times start right of the dial').toBeGreaterThan(right);
      expect.soft(before.point(180, 147)[1], 'top of the dial').toBeGreaterThanOrEqual(0);
      expect.soft(before.point(0, 147)[1], 'bottom of the dial').toBeLessThanOrEqual(height);

      await page.evaluate(() => window.scrollTo(0, document.scrollingElement!.scrollHeight));
      const after = await dial(page);
      expect.soft(after.point(0, 0)[1], 'the dial stays put').toBeCloseTo(before.point(0, 0)[1], 0);
      const button = (await plannerButton(page).boundingBox())!;
      expect.soft(button.y + button.height, 'the button can be reached').toBeLessThanOrEqual(height);
    }
  });
}

/** Brightness at the left and right of the moon's disk, the drawing beside the moon heading. */
async function diskSides(page: Page) {
  const heading = (await page.getByRole('heading', { name: /moonlight/i }).boundingBox())!;
  const boxes = await page.locator('svg').evaluateAll((all) => all.map((s) => s.getBoundingClientRect().toJSON() as DOMRect));
  const disk = boxes.find((b) => b.width >= 30 && b.width <= 100 && b.right <= heading.x + 1
    && b.top < heading.y + heading.height + 40 && b.bottom > heading.y)!;
  expect(disk, 'a drawing beside the moon heading').toBeTruthy();
  const at = (side: number): [number, number] => [disk.x + disk.width / 2 + side * disk.width * 0.34, disk.y + disk.height / 2];
  const [left, right] = (await pixels(page, [at(-1), at(1)])).map((c) => c[0] + c[1] + c[2]);
  return left! > right! + 60 ? 'left' : right! > left! + 60 ? 'right' : `neither (${left}, ${right})`;
}

for (const [name, at, north] of [['waxing', AC1, 'right'], ['waning', '2026-10-31T17:00:00-07:00', 'left']] as const) {
  test(`the ${name} moon's disk is mirrored in the southern hemisphere`, async ({ open }) => {
    const up = await open({ at, scale: 3 });
    await shows(up, 'lit');
    expect(await diskSides(up), 'northern: lit side').toBe(north);
    const down = await open({ spot: fiordland, at, scale: 3 });
    await shows(down, 'lit');
    expect(await diskSides(down), 'southern: lit side').toBe(north === 'right' ? 'left' : 'right');
  });
}
