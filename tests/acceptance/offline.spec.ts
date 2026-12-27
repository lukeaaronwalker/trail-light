// Story 002, AC-23 to AC-26: offline, nothing leaving the phone, new versions and installing.
// These serve their own two builds, so the network can be taken away and the version swapped.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, relative, resolve } from 'node:path';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import {
  AC1, answer, backToToday, chooseZone, coordinatesField, enterPlace, expect, findMe, fixAt, focusChoice, handChoice,
  day, helpButton, locationLine, openPhone, openPlanner, screenText, settingsButton, shows, test, totalAsks, updateGps, visible, yosemite,
  zoneList, type Phone,
} from './app';

// Lets the context see the requests a service worker makes.
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1';
test.describe.configure({ mode: 'parallel' });

const NOT_READY = 'Not saved for offline yet. Keep Trail Light open while you have a signal.';
const B_DESCRIPTION = 'acceptance build B';

let scratch: string;
let buildA: string;
let buildB: string;

/** Builds a copy of the app; `change` edits the copy first. */
function build(name: string, change?: (dir: string) => void): string {
  const repo = resolve('.');
  const dir = join(scratch, name);
  cpSync(repo, dir, {
    recursive: true,
    filter: (from) => !/^(node_modules|\.git|dist|test-results|playwright-report)$/.test(relative(repo, from).split('/')[0]!),
  });
  symlinkSync(join(repo, 'node_modules'), join(dir, 'node_modules'));
  change?.(dir);
  execFileSync('npx', ['vite', 'build'], { cwd: dir, stdio: 'pipe' });
  return join(dir, 'dist');
}

test.beforeAll(() => {
  scratch = mkdtempSync(join(tmpdir(), 'trail-light-offline-'));
  buildA = build('a');
  buildB = build('b', (dir) => {
    writeFileSync(join(dir, 'public/acceptance-b.txt'), 'only in B');
    // A changed source file too, so B's script has its own name, as a real release's would.
    const main = join(dir, 'src/app/main.ts');
    writeFileSync(main, `${readFileSync(main, 'utf8')}\n;(window as any).__release = 'b';\n`);
    const name = readdirSync(join(dir, 'public')).find((f) => /manifest|\.webmanifest$/.test(f));
    if (name) {
      const manifest = JSON.parse(readFileSync(join(dir, 'public', name), 'utf8'));
      writeFileSync(join(dir, 'public', name), JSON.stringify({ ...manifest, description: B_DESCRIPTION }));
    }
  });
});
test.afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.txt': 'text/plain', '.ico': 'image/x-icon',
};

interface Site {
  url: string;
  origin: string;
  root: string;
  broken: ((path: string) => boolean) | null;
  /** Answers 200 with another file in place of the one asked for. */
  swap: ((path: string) => string | null) | null;
  hits: { path: string; worker: boolean; status: number; swapped: boolean }[];
  stop(): Promise<void>;
}

/** A static host under `base`, caching as generously as GitHub Pages does (10 minutes). */
async function host(root: string, base = '/'): Promise<Site> {
  let server: Server;
  const site = { root, broken: null, swap: null, hits: [] } as unknown as Site;
  server = createServer((request, response) => {
    const url = new URL(request.url!, 'http://localhost');
    const path = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : null;
    let file = path === null ? '' : join(site.root, decodeURIComponent(path));
    if (file && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    const other = file ? site.swap?.(relative(site.root, file)) ?? null : null;
    if (other) file = other;
    const found = !!file && existsSync(file);
    const status = !found ? 404 : site.broken?.(relative(site.root, file)) ? 503 : 200;
    site.hits.push({ path: url.pathname + url.search, worker: request.headers['service-worker'] === 'script', status, swapped: !!other });
    response.writeHead(status, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'cache-control': status === 200 ? 'max-age=600' : 'no-store',
    });
    response.end(status === 200 ? readFileSync(file) : '');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  site.origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  site.url = site.origin + base;
  site.stop = () => new Promise<void>((done) => { server.closeAllConnections(); server.close(() => done()); });
  return site;
}

const phoneAt = (browser: Browser, site: Site, phone: Partial<Phone> = {}) =>
  openPhone(browser, site.url, { at: AC1, serviceWorkers: 'allow', ...phone });

async function openSettings(page: Page) {
  await settingsButton(page).click();
  await shows(page, 'Settings');
}

/** Waits on Settings for the text, letting any timer the page relies on run. */
async function settingsSays(page: Page, text: string) {
  await expect.poll(async () => {
    await page.clock.runFor(100);
    const seen = await screenText(page);
    return seen.includes(text) ? text : seen;
  }, { timeout: 8000 }).toBe(text);
}

async function version(page: Page): Promise<string> {
  await shows(page, 'Version');
  return /Version (\S+)/.exec(await screenText(page))![1]!;
}

/** No worker is still downloading, waiting or activating. */
async function settled(page: Page) {
  await expect.poll(() => page.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration();
    return !!r && !r.installing && !r.waiting && r.active?.state === 'activated';
  }), { timeout: 8000 }).toBe(true);
}

/** Version A opened once until it is ready offline; returns its version. */
async function ready(page: Page): Promise<string> {
  await openSettings(page);
  await settingsSays(page, 'Ready to use offline');
  return version(page);
}

/** Empties the browser's HTTP cache, as ten minutes would; what the app saved itself stays. */
async function forgetHttpCache(page: Page) {
  await (await page.context().newCDPSession(page)).send('Network.clearBrowserCache');
}

const loadedFonts = (page: Page) => page.evaluate(async () => {
  await document.fonts.ready;
  return [...document.fonts].filter((f) => /Barlow/.test(f.family) && f.status === 'loaded').length;
});

async function threeScreens(page: Page) {
  const shot = async () => { await loadedFonts(page); return page.screenshot({ animations: 'disabled' }); };
  await shows(page, 'Daylight left', 'GPS fix just now');
  const today = { text: await screenText(page), image: await shot() };
  await openPlanner(page);
  const planner = { text: await screenText(page), image: await shot() };
  await backToToday(page).click();
  await openSettings(page);
  await shows(page, 'Ready to use offline');
  const settings = { text: await screenText(page), image: await shot() };
  await backToToday(page).click();
  return { today, planner, settings };
}

/**
 * Where two pictures visibly differ and by how much, or 'nowhere'. Drawing the same page twice can
 * round the edge of a curve differently: GitHub's machine moved one pixel by 5 shades of 255, so up
 * to 8, which no eye can see, counts as the same.
 */
const differences = (page: Page, before: Buffer, after: Buffer) => page.evaluate(async (pictures) => {
  const [a, b] = await Promise.all(pictures.map(async (base64) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${base64}`;
    await picture.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [picture.width, picture.height];
    const pen = canvas.getContext('2d')!;
    pen.drawImage(picture, 0, 0);
    return pen.getImageData(0, 0, picture.width, picture.height);
  }));
  if (a!.width !== b!.width || a!.height !== b!.height) return `${a!.width}x${a!.height} became ${b!.width}x${b!.height}`;
  const xs: number[] = [];
  const ys: number[] = [];
  let most = 0;
  for (let i = 0; i < a!.data.length; i += 4) {
    const by = Math.max(...[0, 1, 2].map((c) => Math.abs(a!.data[i + c]! - b!.data[i + c]!)));
    if (by <= 8) continue;
    xs.push((i / 4) % a!.width);
    ys.push(Math.floor(i / 4 / a!.width));
    most = Math.max(most, by);
  }
  return xs.length === 0 ? 'nowhere'
    : `${xs.length} pixels, by up to ${most} of 255, in x ${Math.min(...xs)}-${Math.max(...xs)}, y ${Math.min(...ys)}-${Math.max(...ys)}`;
}, [before.toString('base64'), after.toString('base64')]);

for (const base of ['/', '/trail-light/']) {
  test(`AC-23: served from ${base}, all three screens work the same with no network`, async ({ browser }) => { // AC-23
    const site = await host(buildA, base);
    const { page, context } = await phoneAt(browser, site);
    await ready(page);
    await backToToday(page).click();
    const online = await threeScreens(page);
    expect(await loadedFonts(page)).toBeGreaterThan(0);
    await page.close();
    await site.stop();
    await context.setOffline(true);

    const again = await context.newPage();
    await again.goto(site.url);
    const offline = await threeScreens(again);
    expect(await loadedFonts(again), 'Barlow offline').toBeGreaterThan(0);
    for (const screen of ['today', 'planner', 'settings'] as const) {
      expect.soft(offline[screen].text, screen).toBe(online[screen].text);
      const where = await differences(again, online[screen].image, offline[screen].image);
      if (where !== 'nowhere') {
        writeFileSync(test.info().outputPath(`${screen}-online.png`), online[screen].image);
        writeFileSync(test.info().outputPath(`${screen}-offline.png`), offline[screen].image);
      }
      expect.soft(where, `where ${screen} looks different offline`).toBe('nowhere');
    }
    await again.reload();
    await shows(again, 'Daylight left');
    await context.close();
  });
}

test('AC-23: until everything is saved, Settings says it is not', async ({ browser }) => { // AC-23
  const site = await host(buildA);
  site.broken = (path) => /\.png$/.test(path);
  const { page, context } = await phoneAt(browser, site);
  await openSettings(page);
  await settingsSays(page, NOT_READY);
  await expect.poll(() => site.hits.some((h) => h.status === 503)).toBe(true);
  await page.clock.runFor(2000);
  await shows(page, NOT_READY);
  expect(await screenText(page)).not.toContain('Ready to use offline');
  await context.close();
  await site.stop();
});

test('AC-24: nothing leaves the phone', async ({ browser }) => { // AC-24
  const site = await host(buildA);
  const requests: string[] = [];
  let fromWorker = 0;
  const { page, context } = await phoneAt(browser, site, {
    saved: false,
    watch: (c) => c.on('request', (r) => {
      if (r.serviceWorker()) fromWorker += 1;
      requests.push(`${r.url()} ${r.postData() ?? ''} ${r.headers()['referer'] ?? ''}`);
    }),
  });
  await page.getByRole('button', { name: 'Use my location' }).click();
  await shows(page, 'Daylight left');
  await openPlanner(page);
  await backToToday(page).click();
  const script = async () => new URL(await page.evaluate(async () => (await navigator.serviceWorker.ready).active!.scriptURL)).pathname;
  await ready(page);
  await settled(page);
  const worker = await script();
  const before = site.hits.length;

  const again = await context.newPage();
  await again.goto(site.url);
  await shows(again, 'Daylight left');
  await openPlanner(again);
  await backToToday(again).click();
  await openSettings(again);
  await visible(again, false);
  await visible(again, true);
  await again.clock.runFor(2000);
  await settled(again);
  await again.waitForTimeout(500);

  expect(fromWorker, "the worker's own requests are watched too").toBeGreaterThan(0);
  expect(requests.filter((r) => !r.startsWith(`${site.origin}/`)), 'requests to other addresses').toEqual([]);
  const everything = [...requests, ...site.hits.map((h) => h.path)];
  expect(everything.filter((r) => /36\.1(?!\d)|112\.1|latitude|longitude|[?&](lat|lon|lng)=/i.test(r.replace(site.origin, ''))), 'requests with a location').toEqual([]);
  const after = site.hits.slice(before).map((h) => h.path.split('?')[0]);
  expect(after.filter((p) => p !== worker), 'after Ready, only the version check').toEqual([]);
  await context.close();
  await site.stop();
});

/** A is ready offline, then the server moves on to B. */
async function upgrade(browser: Browser, broken: Site['broken'] = null) {
  const site = await host(buildA);
  const { page, context } = await phoneAt(browser, site);
  const a = await ready(page);
  await backToToday(page).click();
  await settled(page);
  await page.close();
  site.root = buildB;
  site.broken = broken;
  site.hits.length = 0;
  return { site, context, a };
}

const fetchedB = (site: Site) => expect.poll(() => site.hits.some((h) => /acceptance-b|sw/.test(h.path)), { timeout: 8000 }).toBe(true);

async function newVersionIn(site: Site, page: Page) {
  await expect.poll(() => site.hits.some((h) => h.path.endsWith('acceptance-b.txt')), { timeout: 8000 }).toBe(true);
  await settled(page);
}

test('AC-25: the next opening gets version B, offline too, and not while it is being looked at', async ({ browser }) => { // AC-25
  const { site, context, a } = await upgrade(browser);
  const looking = await context.newPage();
  await looking.goto(site.url);
  await looking.evaluate(() => { (window as any).__same = true; });
  await openSettings(looking);
  await newVersionIn(site, looking);
  await looking.waitForTimeout(700);
  expect(await looking.evaluate(() => (window as any).__same), 'not reloaded while looked at').toBe(true);
  await shows(looking, 'Settings', `Version ${a}`);
  await looking.close();

  const page = await context.newPage();
  await page.goto(site.url);
  await openSettings(page);
  const b = await version(page);
  expect(b).not.toBe(a);
  await page.close();
  await site.stop();
  await context.setOffline(true);
  const offline = await context.newPage();
  await offline.goto(site.url);
  await shows(offline, 'Daylight left');
  await openSettings(offline);
  await shows(offline, `Version ${b}`, 'Ready to use offline');
  const description = await offline.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel=manifest]')!;
    return (await (await fetch(link.href)).json()).description;
  });
  expect(description, "B's own files, not copies left in the browser's cache").toBe(B_DESCRIPTION);
  await context.close();
});

test('AC-25: an app left open finds B on return, and shows it on the next return', async ({ browser }) => { // AC-25
  const site = await host(buildA);
  const { page, context } = await phoneAt(browser, site);
  const a = await ready(page);
  await settled(page);
  site.root = buildB;
  site.hits.length = 0;
  await visible(page, false);
  await visible(page, true); // returned to, with a signal
  await newVersionIn(site, page);
  await visible(page, false);
  await visible(page, true).catch(() => {}); // the page may be replaced under us
  await expect.poll(async () => {
    try {
      if (await settingsButton(page).isVisible()) await settingsButton(page).click({ timeout: 500 });
      return /Version (\S+)/.exec(await screenText(page))?.[1] ?? a;
    } catch {
      return a;
    }
  }, { timeout: 8000, message: 'Settings shows a new version' }).not.toBe(a);
  await context.close();
  await site.stop();
});

const PARTS: [string, (path: string) => boolean][] = [
  ['its page', (p) => p === 'index.html'],
  ['a script', (p) => /^assets\/.*\.js$/.test(p)],
  ['a font', (p) => /barlow-600.*\.woff2$/.test(p)],
  ['the manifest', (p) => /manifest/.test(p)],
  ['an icon', (p) => /\.png$/.test(p)],
  ['its last new file', (p) => p === 'acceptance-b.txt'],
];
for (const [part, broken] of PARTS) {
  test(`AC-25: if B fails to download ${part}, A goes on working, offline too`, async ({ browser }) => { // AC-25
    const { site, context, a } = await upgrade(browser, broken);
    const first = await context.newPage();
    await first.goto(site.url);
    await fetchedB(site);
    await expect.poll(() => site.hits.some((h) => h.status === 503), { timeout: 8000, message: `${part} was asked for` }).toBe(true);
    await settled(first);
    await first.close();
    const second = await context.newPage();
    await second.goto(site.url);
    await openSettings(second);
    await shows(second, `Version ${a}`, 'Ready to use offline');
    await second.close();
    await site.stop();
    await context.setOffline(true);
    const offline = await context.newPage();
    await forgetHttpCache(offline);
    await offline.goto(site.url);
    await shows(offline, 'Daylight left', 'Sunset 5:46 PM');
    expect(await loadedFonts(offline)).toBeGreaterThan(0);
    await openPlanner(offline);
    await backToToday(offline).click();
    await openSettings(offline);
    await shows(offline, `Version ${a}`, 'Ready to use offline');
    await context.close();
  });
}

/** What a wrong download must not do: replace A, or keep a good B out later. */
async function survivesThenUpgrades(browser: Browser, spoil: (site: Site) => void) {
  const { site, context, a } = await upgrade(browser);
  spoil(site);
  const first = await context.newPage();
  await first.goto(site.url);
  await expect.poll(() => site.hits.some((h) => h.swapped), { timeout: 8000, message: 'the wrong file was asked for' }).toBe(true);
  await settled(first);
  await first.waitForTimeout(300);
  await settled(first);
  await first.close();

  const worksAsA = async (when: string) => {
    const page = await context.newPage();
    await forgetHttpCache(page);
    await page.goto(site.url);
    await shows(page, 'Daylight left', 'Sunset 5:46 PM');
    expect(await loadedFonts(page), `Barlow ${when}`).toBeGreaterThan(0);
    await openSettings(page);
    await shows(page, `Version ${a}`, 'Ready to use offline');
    await page.close();
  };
  await worksAsA('with a signal');
  await context.setOffline(true);
  await worksAsA('with no signal');
  await context.setOffline(false);

  site.swap = null;
  await expect.poll(async () => {
    const page = await context.newPage();
    try {
      await page.goto(site.url);
      await openSettings(page);
      await visible(page, false);
      await visible(page, true).catch(() => {});
      await page.waitForTimeout(400);
      return await version(page);
    } finally {
      await page.close();
    }
  }, { timeout: 15_000, message: 'the healthy B gets in' }).not.toBe(a);
  await site.stop();
  await context.setOffline(true);
  const offline = await context.newPage();
  await offline.goto(site.url);
  await shows(offline, 'Daylight left');
  expect(await offline.evaluate(() => (window as any).__release)).toBe('b');
  await context.close();
}

const WRONG: [string, (path: string) => boolean][] = [
  ['the script', (p) => /^assets\/.*\.js$/.test(p)],
  ['the styles', (p) => /^assets\/.*\.css$/.test(p)],
  ['a font', (p) => /barlow-600.*\.woff2$/.test(p)],
  ['the manifest', (p) => /manifest/.test(p)],
  ['an icon', (p) => /icon-512.*\.png$/.test(p)],
];
for (const [part, hit] of WRONG) {
  test(`AC-25: B's page arriving in place of ${part} leaves A working, and a later B installs`, async ({ browser }) => { // AC-25
    await survivesThenUpgrades(browser, (site) => {
      site.swap = (path) => (hit(path) ? join(buildB, 'index.html') : null);
    });
  });
}

test("AC-25: a stale page beside B's worker leaves A working, and a later B installs", async ({ browser }) => { // AC-25
  await survivesThenUpgrades(browser, (site) => {
    site.swap = (path) => (path === 'index.html' ? join(buildA, 'index.html') : null);
  });
});

for (const signal of ['the app is returned to', 'the signal comes back']) {
  test(`AC-23: a first download that failed finishes when ${signal}, without closing the app`, async ({ browser }) => { // AC-23
    const site = await host(buildA);
    let failures = 1;
    site.broken = (path) => /icon-512.*\.png$/.test(path) && failures-- > 0;
    const { page, context } = await phoneAt(browser, site);
    await openSettings(page);
    await expect.poll(() => site.hits.some((h) => h.status === 503), { timeout: 8000 }).toBe(true);
    await page.waitForTimeout(500);
    await page.clock.runFor(1000);
    await shows(page, NOT_READY);
    if (signal === 'the app is returned to') {
      await visible(page, false);
      await visible(page, true);
    } else {
      await context.setOffline(true);
      await context.setOffline(false);
      await page.evaluate(() => window.dispatchEvent(new Event('online')));
    }
    await settingsSays(page, 'Ready to use offline');
    await site.stop();
    await context.setOffline(true);
    const offline = await context.newPage();
    await offline.goto(site.url);
    await shows(offline, 'Daylight left');
    await context.close();
  });
}

/** A is ready, then the phone empties what it saved; `page` stays open. */
async function evicted(browser: Browser) {
  const site = await host(buildA);
  const { page, context } = await phoneAt(browser, site);
  await ready(page);
  await settled(page);
  await backToToday(page).click();
  await page.evaluate(async () => { for (const key of await caches.keys()) await caches.delete(key); });
  return { site, page, context };
}

async function worksOffline(site: Site, context: BrowserContext) {
  await site.stop();
  await context.setOffline(true);
  const offline = await context.newPage();
  await forgetHttpCache(offline);
  await offline.goto(site.url);
  await shows(offline, 'Daylight left');
  expect(await loadedFonts(offline)).toBeGreaterThan(0);
}

test('AC-23: with its saved files deleted it does not say it is ready', async ({ browser }) => { // AC-23
  const { site, page, context } = await evicted(browser);
  site.broken = () => true; // nothing can be fetched again
  await openSettings(page);
  await settingsSays(page, NOT_READY);
  expect(await screenText(page)).not.toContain('Ready to use offline');
  await context.close();
  await site.stop();
});

test('AC-23: deleted files are filled again at the next opening with a signal', async ({ browser }) => { // AC-23
  const { site, page, context } = await evicted(browser);
  await page.close();
  const again = await context.newPage();
  await forgetHttpCache(again);
  await again.goto(site.url);
  await openSettings(again);
  await settingsSays(again, 'Ready to use offline');
  await worksOffline(site, context);
  await context.close();
});

test('AC-23: left open with a signal, deleted files are filled again', async ({ browser }) => { // AC-23
  const { site, page, context } = await evicted(browser);
  await openSettings(page);
  await settingsSays(page, NOT_READY);
  await visible(page, false);
  await visible(page, true);
  await settingsSays(page, 'Ready to use offline');
  await worksOffline(site, context);
  await context.close();
});

test('AC-23: a refill that failed is tried again on return', async ({ browser }) => { // AC-23
  const { site, page, context } = await evicted(browser);
  await page.close();
  site.broken = (path) => /icon-512.*\.png$/.test(path); // the first refill can't finish
  const again = await context.newPage();
  await forgetHttpCache(again);
  await again.goto(site.url);
  await openSettings(again);
  await expect.poll(() => site.hits.some((h) => h.status === 503), { timeout: 8000 }).toBe(true);
  await again.waitForTimeout(500);
  await settingsSays(again, NOT_READY);
  site.broken = null;
  await visible(again, false);
  await visible(again, true);
  await settingsSays(again, 'Ready to use offline');
  await worksOffline(site, context);
  await context.close();
});

test('AC-26: installable, from a folder of a site', async ({ browser }) => { // AC-26
  const site = await host(buildA, '/trail-light/');
  const { page, context } = await phoneAt(browser, site);
  await shows(page, 'Daylight left');
  const found = await page.evaluate(async () => {
    const size = async (url: string) => {
      const response = await fetch(url);
      const image = await createImageBitmap(await response.blob());
      return { ok: response.ok, size: `${image.width}x${image.height}` };
    };
    const link = document.querySelector<HTMLLinkElement>('link[rel=manifest]')!;
    const response = await fetch(link.href);
    const manifest = await response.json();
    const icons = [];
    for (const icon of manifest.icons) icons.push({ declared: icon.sizes, ...await size(new URL(icon.src, link.href).href) });
    const touch = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')!;
    const start = new URL(manifest.start_url, link.href);
    return {
      ok: response.ok, name: manifest.name, display: manifest.display, start: start.pathname,
      startOk: (await fetch(start)).ok, icons, touch: await size(touch.href),
    };
  });
  expect(found.ok).toBe(true);
  expect(found.name).toBe('Trail Light');
  expect(found.display).toBe('standalone');
  expect(found.start).toMatch(/^\/trail-light\//);
  expect(found.startOk).toBe(true);
  for (const wanted of ['192x192', '512x512']) {
    expect(found.icons, wanted).toContainEqual({ declared: wanted, ok: true, size: wanted });
  }
  expect(found.touch).toEqual({ ok: true, size: '180x180' });
  expect(site.hits.filter((h) => h.status !== 200 && !h.path.endsWith('favicon.ico'))).toEqual([]);
  await context.close();
  await site.stop();
});

test('003 AC-13: a reload with no network keeps the place, the switch, the hand and the focus', async ({ browser }) => { // 003 AC-13
  const site = await host(buildA);
  const { page, context } = await phoneAt(browser, site);
  await ready(page);
  await backToToday(page).click();
  await enterPlace(page, '37.75, -119.6', 'Pacific');
  await openSettings(page);
  await findMe(page).click();
  await handChoice(page, 'Left').check();
  await focusChoice(page, 'Full dark').check();
  await settled(page);
  await site.stop();
  await context.setOffline(true);
  await page.reload();
  await shows(page, '37.750° N, 119.600° W', 'Entered by hand', 'Full dark in');
  await openSettings(page);
  await expect(findMe(page)).not.toBeChecked();
  await expect(handChoice(page, 'Left')).toBeChecked();
  await expect(focusChoice(page, 'Full dark')).toBeChecked();
  expect(await page.evaluate(() => document.cookie), 'no cookie carries the place').toBe('');
  await context.close();
});

/** A ready and open, B on the server and found by a return. */
async function waitingVersion(browser: Browser, phone: Partial<Phone>, before: (page: Page) => Promise<void>) {
  const site = await host(buildA);
  const { page, context } = await phoneAt(browser, site, phone);
  await ready(page);
  await backToToday(page).click();
  await settled(page);
  await before(page);
  await page.evaluate(() => { (window as any).__same = true; });
  site.root = buildB;
  site.hits.length = 0;
  await visible(page, false);
  await visible(page, true);
  await newVersionIn(site, page);
  return { site, page, context };
}

test('004: a version that arrives while Help is open reopens the planner as it was', async ({ browser }) => { // 004 Experience
  const { site, page, context } = await waitingVersion(browser, {}, async (p) => {
    await openPlanner(p);
    await day(p, 'Oct 25').click();
    await helpButton(p).click();
  });
  await visible(page, false);
  await visible(page, true).catch(() => {});
  await expect.poll(() => page.evaluate(() => (window as any).__release).catch(() => null), { timeout: 8000 }).toBe('b');
  await shows(page, 'Sun, Oct 25', 'Morning Evening Daylight');
  await context.close();
  await site.stop();
});

test('003 AC-12: a waiting version does not reload an open form', async ({ browser }) => { // 003 AC-12
  const { site, page, context } = await waitingVersion(browser, {}, async (p) => {
    await locationLine(p).click();
    await coordinatesField(p).fill('37.75, -119.6');
    await chooseZone(p, 'Pacific');
  });
  await visible(page, false);
  await visible(page, true);
  await page.waitForTimeout(700);
  await page.clock.runFor(1000);
  expect(await page.evaluate(() => (window as any).__same), 'not reloaded').toBe(true);
  await expect(coordinatesField(page)).toHaveValue('37.75, -119.6');
  expect(await zoneList(page).evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text)).toMatch(/^Pacific, UTC/);
  await context.close();
  await site.stop();
});

for (const on of [true, false]) {
  test(`003 AC-3: a return that reloads for a new version asks once in all, switch ${on ? 'on' : 'off'}`, async ({ browser }) => { // 003 AC-3
    const { site, page, context } = await waitingVersion(browser, { gps: { kind: 'wait' } }, async (p) => {
      if (!on) {
        await openSettings(p);
        await findMe(p).click();
        await p.reload();
        await updateGps(p).click();
      }
      await shows(p, 'finding you…');
    });
    const before = await totalAsks(page);
    await visible(page, false);
    await visible(page, true).catch(() => {});
    await expect.poll(() => page.evaluate(() => (window as any).__release).catch(() => null), { timeout: 8000 }).toBe('b');
    await page.waitForTimeout(500);
    expect(await totalAsks(page) - before).toBe(1);
    await answer(page, 0, fixAt(yosemite));
    await shows(page, '37.750° N', 'GPS fix just now');
    await context.close();
    await site.stop();
  });
}
