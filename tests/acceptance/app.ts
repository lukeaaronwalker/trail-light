// What the story 002 browser tests share: a faked phone (clock, zone, color scheme, GPS, a saved
// fix) and matchers for what the screen says. Expected values come from the story, never from here.
import { test as base, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

export { expect };

export interface Spot { latitude: number; longitude: number; zone: string }
const spot = (latitude: number, longitude: number, zone: string): Spot => ({ latitude, longitude, zone });
export const grandCanyon = spot(36.1, -112.1, 'America/Phoenix');
export const yosemite = spot(37.75, -119.6, 'America/Los_Angeles');
export const fairbanks = spot(64.8, -147.7, 'America/Anchorage');
export const kotzebue = spot(66.9, -162.6, 'America/Nome');
export const utqiagvik = spot(71.3, -156.8, 'America/Anchorage');
export const longyearbyen = spot(78.2, 15.6, 'Arctic/Longyearbyen');
export const fiordland = spot(-44.7, 167.9, 'Pacific/Auckland');
export const everest = spot(27.99, 86.93, 'Asia/Kathmandu');

/** AC-1's instant: 2026-10-20 17:00 MST. */
export const AC1 = '2026-10-20T17:00:00-07:00';

export type Gps =
  | { kind: 'fix'; latitude: number; longitude: number }
  | { kind: 'fail'; code: 1 | 2 | 3 }
  | { kind: 'wait' }; // never answers until the test does

export const fixAt = (s: Spot): Gps => ({ kind: 'fix', latitude: s.latitude, longitude: s.longitude });
export const denied: Gps = { kind: 'fail', code: 1 };
export const unavailable: Gps = { kind: 'fail', code: 2 };
export const timedOut: Gps = { kind: 'fail', code: 3 };

export interface Phone {
  /** The place GPS reports and, unless `saved` says otherwise, the one already saved. */
  spot?: Spot;
  at: string;
  gps?: Gps;
  /** false: nothing saved (first run). */
  saved?: boolean;
  zone?: string;
  scheme?: 'light' | 'dark';
  url?: string;
  viewport?: { width: number; height: number };
  scale?: number;
  brokenStorage?: boolean;
  /** When the saved fix was made, if not at `at`. */
  fixedAt?: string;
  /** Storage reads, but every write fails: a full phone. */
  fullStorage?: boolean;
  serviceWorkers?: 'allow' | 'block';
  /** Called before the first page opens. */
  watch?: (context: BrowserContext) => void;
}

export async function openPhone(browser: Browser, baseURL: string, phone: Phone) {
  const where = phone.spot ?? grandCanyon;
  const context = await browser.newContext({
    baseURL,
    locale: 'en-US',
    timezoneId: phone.zone ?? where.zone,
    colorScheme: phone.scheme ?? 'light',
    viewport: phone.viewport ?? { width: 390, height: 844 },
    deviceScaleFactor: phone.scale ?? 1,
    hasTouch: true,
    serviceWorkers: phone.serviceWorkers ?? 'block',
  });
  const at = new Date(phone.at);
  await context.clock.install({ time: new Date(at.getTime() - 60_000) });
  await context.clock.pauseAt(at);
  await context.addInitScript(({ gps }) => {
    const w = window as any;
    const store = Storage.prototype.setItem; // kept: a test may make later writes fail
    w.__gps = gps;
    w.__asks = 0;
    w.__pending = [];
    const answer = (ok: any, fail: any, g: any) => {
      if (g.kind === 'fix') {
        ok({ coords: { latitude: g.latitude, longitude: g.longitude, accuracy: 25 }, timestamp: Date.now() });
      } else fail({ code: g.code, message: 'faked' });
    };
    w.__answer = (index: number, g: any) => answer(w.__pending[index].ok, w.__pending[index].fail, g);
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition(ok: any, fail: any) {
          w.__asks += 1;
          // Also counted across reloads of this tab, for an app that reloads itself.
          store.call(sessionStorage, 'acceptance.asks', String(Number(sessionStorage.getItem('acceptance.asks')) + 1));
          const g = w.__gps;
          if (g.kind === 'wait') w.__pending.push({ ok, fail });
          else queueMicrotask(() => answer(ok, fail, g));
        },
        watchPosition() { return 0; },
        clearWatch() {},
      },
    });
  }, { gps: phone.gps ?? fixAt(where) });
  if (phone.brokenStorage) {
    await context.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() { throw new DOMException('faked', 'SecurityError'); },
      });
    });
  } else if (phone.saved !== false) {
    // The stored form is story 001's; seeding it stands for "a fix saved earlier".
    await context.addInitScript((fix) => {
      if (!localStorage.getItem('trail-light.fix')) localStorage.setItem('trail-light.fix', fix);
    }, JSON.stringify({
      latitude: where.latitude, longitude: where.longitude, timeZone: where.zone,
      accuracyM: 25, fixedAt: new Date(phone.fixedAt ?? phone.at).toISOString(),
    }));
  }
  if (phone.fullStorage) {
    await context.addInitScript(() => {
      Storage.prototype.setItem = () => { throw new DOMException('faked', 'QuotaExceededError'); };
    });
  }
  phone.watch?.(context);
  const page = await context.newPage();
  await page.goto(phone.url ?? baseURL);
  return { page, context };
}

/** `open(phone)` gives a page on a faked phone; every context is closed after the test. */
export const test = base.extend<{ open: (phone: Phone) => Promise<Page> }>({
  open: async ({ browser, baseURL }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async (phone) => {
      const { page, context } = await openPhone(browser, baseURL!, phone);
      contexts.push(context);
      return page;
    });
    for (const context of contexts) await context.close();
  },
});

export const setGps = (page: Page, gps: Gps) => page.evaluate((g) => { (window as any).__gps = g; }, gps);
export const asks = (page: Page) => page.evaluate(() => (window as any).__asks as number);
/** Requests made by this tab, reloads included. */
export const totalAsks = (page: Page) => page.evaluate(() => Number(sessionStorage.getItem('acceptance.asks')));
export const answer = (page: Page, index: number, gps: Gps) =>
  page.evaluate(([i, g]) => (window as any).__answer(i, g), [index, gps] as const);

/** The screen locks or the app is left (false), or is looked at again (true). */
export async function visible(page: Page, shown: boolean): Promise<void> {
  await page.evaluate((s) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (s ? 'visible' : 'hidden') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => !s });
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  }, shown);
}

// --- What the screen says ---

export const screenText = async (page: Page): Promise<string> =>
  (await page.locator('body').innerText()).replace(/\s+/g, ' ').trim();

// Story: "a sky time may differ by 1 minute, a length or countdown by 2 and a percentage by 2".
// An age ("15h ago") is none of these and stays exact.
const TOKEN = /(\d{1,2}:\d{2} [AP]M)|((?:\d+h )?\d+m(?![a-z]| ago))|(\d+%)/g;
const PATTERNS = [
  '(?<![\\d:])(\\d{1,2}:\\d{2} [AP]M)',
  '(?<!\\d|\\dh )((?:\\d+h )?\\d+m)(?![a-z])',
  '(?<!\\d)(\\d+%)',
];
const TOLERANCE = [1, 2, 2];

function amount(kind: number, text: string): number {
  if (kind === 0) {
    const [, h, m, half] = /(\d+):(\d+) (.)M/.exec(text)!;
    return ((Number(h) % 12) + (half === 'P' ? 12 : 0)) * 60 + Number(m);
  }
  if (kind === 1) {
    const [, h, m] = /(?:(\d+)h )?(\d+)m/.exec(text)!;
    return Number(h ?? 0) * 60 + Number(m);
  }
  return parseInt(text, 10);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whether `text` holds `expected`, with the story's tolerances on its times, lengths and percentages. */
export function holds(text: string, expected: string): boolean {
  const wanted: { kind: number; value: number }[] = [];
  let source = '';
  let from = 0;
  for (const m of expected.matchAll(TOKEN)) {
    const kind = m[1] ? 0 : m[2] ? 1 : 2;
    source += escape(expected.slice(from, m.index)) + PATTERNS[kind];
    wanted.push({ kind, value: amount(kind, m[0]) });
    from = m.index + m[0].length;
  }
  source += escape(expected.slice(from));
  const pattern = new RegExp(source, 'g');
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    if (wanted.every(({ kind, value }, i) => Math.abs(amount(kind, m![i + 1]!) - value) <= TOLERANCE[kind]!)) return true;
    pattern.lastIndex = m.index + 1;
  }
  return false;
}

/** Waits for each text. On failure "Received" is what the screen said. */
export async function shows(page: Page, ...expected: string[]): Promise<void> {
  for (const one of expected) {
    await expect.poll(async () => {
      const text = await screenText(page);
      return holds(text, one) ? one : text;
    }, { message: `screen shows "${one}"`, timeout: 4000 }).toBe(one);
  }
}

/** A table or list row. The story's commas in it separate lines on screen, so they are ignored. */
export async function row(page: Page, ...expected: string[]): Promise<void> {
  for (const one of expected) {
    const wanted = one.replace(/,/g, '');
    await expect.poll(async () => {
      const text = (await screenText(page)).replace(/,/g, '');
      return holds(text, wanted) ? wanted : text;
    }, { message: `screen has the row "${wanted}"`, timeout: 4000 }).toBe(wanted);
  }
}

export async function lacks(page: Page, ...unwanted: (string | RegExp)[]): Promise<void> {
  const text = await screenText(page);
  for (const one of unwanted) {
    if (typeof one === 'string') expect(text).not.toContain(one);
    else expect(text).not.toMatch(one);
  }
}

// --- Moving around ---

export const settingsButton = (page: Page) => page.getByRole('button', { name: 'Settings', exact: true });
export const plannerButton = (page: Page) => page.getByRole('button', { name: 'Planner' });
export const helpButton = (page: Page) => page.getByRole('button', { name: 'Help', exact: true });
export const backToToday = (page: Page) => page.getByRole('button', { name: /^\W*Today$/ });
export const arrow = (page: Page, which: 'previous' | 'next') =>
  page.getByRole('button', { name: new RegExp(which, 'i') });
/** A planner day by its spoken label, "Tue, Oct 20. …". */
export const day = (page: Page, monthDay: string) =>
  page.getByRole('button', { name: new RegExp(`^\\w{3}, ${monthDay}\\b`) });

export async function openPlanner(page: Page): Promise<void> {
  await plannerButton(page).click();
  await shows(page, 'Morning Evening Daylight');
}

/** What the phone's date picker does once a date is chosen in it. */
export async function chooseInPicker(page: Page, date: string): Promise<void> {
  await page.locator('input[type=date]').evaluate((input: HTMLInputElement, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, date);
}

export async function chooseAppearance(page: Page, name: 'Dark' | 'Light' | 'System' | 'Time of day') {
  await page.getByRole('radio', { name: new RegExp(`^${name}`) }).check();
}

// --- Story 003: the bar, the location line, the form and the settings ---

/** The bar's button for a new fix, in either of its two states. */
export const updateGps = (page: Page) => page.getByRole('button', { name: /^\W*(Update GPS|Finding…)$/ });
/** Today's coordinates, which open `Enter coordinates`. */
export const locationLine = (page: Page) => page.getByRole('button', { name: /\d+\.\d{3}° [NS]/ });
export const enterCoordinates = (page: Page) => page.getByRole('button', { name: 'Enter coordinates' });
export const showThisPlace = (page: Page) => page.getByRole('button', { name: 'Show this place' });
export const cancel = (page: Page) => page.getByRole('button', { name: 'Cancel' });
export const coordinatesField = (page: Page) => page.getByLabel('Latitude, longitude');
export const zoneList = (page: Page) => page.getByLabel('Time zone there');

export const zoneChoices = (page: Page) => zoneList(page).evaluate((list: HTMLSelectElement) =>
  [...list.options].map((o) => o.text.trim()));

/** The choice whose text is `name`, then its offset: "Arizona, UTC−7". */
export async function chooseZone(page: Page, name: string): Promise<void> {
  const index = (await zoneChoices(page)).findIndex((text) => text.startsWith(`${name}, UTC`));
  expect(index, `"${name}" is in the time zone list`).toBeGreaterThanOrEqual(0);
  await zoneList(page).selectOption({ index });
}

/** From Today or the location screen: types a place in and shows it. */
export async function enterPlace(page: Page, typed: string, zone: string): Promise<void> {
  await locationLine(page).or(enterCoordinates(page)).first().click();
  await coordinatesField(page).fill(typed);
  await chooseZone(page, zone);
  await showThisPlace(page).click();
  await shows(page, 'Entered by hand');
}

export const findMe = (page: Page) => page.getByRole('switch', { name: /Find me when the app opens/ })
  .or(page.getByRole('checkbox', { name: /Find me when the app opens/ }));

export const group = (page: Page, name: RegExp) =>
  page.getByRole('radiogroup', { name }).or(page.getByRole('group', { name })).first();
export const handChoice = (page: Page, hand: 'Left' | 'Right') =>
  group(page, /Handedness/).getByRole('radio', { name: hand });
export type Focus = 'Sunset and sunrise' | 'Last and first light' | 'Horizon gone and back' | 'Full dark';
export const focusChoice = (page: Page, focus: Focus) =>
  group(page, /Dial focus/).getByRole('radio', { name: new RegExp(`^${focus}`) });

/** Opens Settings from a screen with its button, does `change`, and goes back. */
export async function inSettings(page: Page, change: () => Promise<unknown>): Promise<void> {
  await settingsButton(page).click();
  await change();
  await backToToday(page).click();
}

/** The filled tag around `words`: its two colors and all it holds. */
export async function tag(page: Page, words: string) {
  await shows(page, words);
  return page.getByText(words).last().evaluate((el) => {
    let box: Element = el;
    while (box.parentElement && getComputedStyle(box).backgroundColor === 'rgba(0, 0, 0, 0)') box = box.parentElement;
    return {
      fill: getComputedStyle(box).backgroundColor, ink: getComputedStyle(el).color,
      text: (box as HTMLElement).innerText.replace(/\s+/g, ' ').trim(),
    };
  });
}

export const cssColor = (h: string) => `rgb(${hex(h).join(', ')})`;

// --- What is painted ---

export type Rgb = [number, number, number];
export const hex = (h: string): Rgb => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
export const same = (a: Rgb, b: Rgb, within = 4) => a.every((v, i) => Math.abs(v - b[i]!) <= within);

/** The background behind the top left corner of the screen. */
export async function appearance(page: Page): Promise<'light' | 'dark' | string> {
  const color = await page.evaluate(() => {
    for (let el: Element | null = document.elementFromPoint(3, 3); el; el = el.parentElement) {
      const bg = getComputedStyle(el).backgroundColor;
      if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
    }
    return 'none';
  });
  const rgb = (color.match(/\d+/g) ?? []).slice(0, 3).map(Number) as Rgb;
  if (rgb.length === 3 && same(rgb, hex('F3F6F8'), 2)) return 'light';
  if (rgb.length === 3 && same(rgb, hex('05090D'), 2)) return 'dark';
  return color;
}

export const looks = (page: Page, wanted: 'light' | 'dark') =>
  expect.poll(() => appearance(page), { message: `the screen is ${wanted}`, timeout: 4000 }).toBe(wanted);

/** Colors of the screen at points given in CSS pixels. */
export async function pixels(page: Page, points: [number, number][]): Promise<Rgb[]> {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async ({ png, points }) => {
    const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(image, 0, 0);
    const scale = image.width / window.innerWidth;
    return points.map(([x, y]) => Array.from(g.getImageData(Math.floor(x * scale), Math.floor(y * scale), 1, 1).data.slice(0, 3)));
  }, { png, points }) as Promise<Rgb[]>;
}

/**
 * The dial is the widest drawing on screen, a 350 box (story, "Look"). Angles are clockwise from the
 * bottom; radii are in box units.
 */
export async function dial(page: Page) {
  await expect(page.locator('svg').first()).toBeAttached();
  const box = await page.evaluate(() => {
    const svg = [...document.querySelectorAll('svg')]
      .sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]!;
    const view = svg.viewBox.baseVal;
    const m = svg.getScreenCTM()!;
    const center = new DOMPoint(view.x + view.width / 2, view.y + view.height / 2).matrixTransform(m);
    return { x: center.x, y: center.y, unit: m.a, width: view.width };
  });
  const point = (degrees: number, radius: number): [number, number] => {
    const a = (degrees * Math.PI) / 180;
    return [box.x - radius * box.unit * Math.sin(a), box.y + radius * box.unit * Math.cos(a)];
  };
  return { ...box, point, colors: (at: [number, number][]) => pixels(page, at.map(([d, r]) => point(d, r))) };
}

/** Degrees round the dial for an hour of elapsed time after midnight. */
export const hours = (h: number, m = 0) => (h + m / 60) * 15;
