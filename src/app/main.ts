// The app's state and its events: which screen is shown, the fix in use, and when to redraw.
// Each screen is a function from state to HTML; nothing here calculates a sky or words a phrase.

import { locate, savedFix, type Fix, type FixFailure } from '../location';
import { asMode, themeFor, type Mode } from './appearance';
import './app.css';
import { locationScreen } from './locationScreen';
import { registerOffline } from './offline';
import { isPlannable, markDays, moveMonth, plannerFrame, plannerParts, todayAt, wrongClockFrame } from './planner';
import { offlineText, settingsScreen } from './settings';
import { phoneStorage } from './storage';
import { afterRequest, todayFrame, todayParts, type FixNote } from './today';

const APPEARANCE_KEY = 'trail-light.appearance';
const RESUME_KEY = 'trail-light.resume';

type Screen = 'home' | 'planner' | 'settings'; // home is Today, or the location screen without a fix

const app = document.querySelector<HTMLElement>('#app')!;
const storage = phoneStorage();
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const standalone = window.matchMedia('(display-mode: standalone)').matches
  || (navigator as { standalone?: boolean }).standalone === true;
const version = document.querySelector<HTMLMetaElement>('meta[name=version]')?.content || 'dev';

let fix: Fix | null = savedFix(storage);
let mode: Mode = 'timeOfDay';
try {
  mode = asMode(storage.getItem(APPEARANCE_KEY));
} catch { /* unreadable counts as never chosen */ }
let screen: Screen = 'home';
let chosen = ''; // the planner's date
let note: FixNote = null;
let finding = false;
let failure: FixFailure | null = null;
let offlineReady = false;
let requests = 0;
let shown = ''; // which screen's frame is in the page
let parts: Record<string, string> = {};

function applyTheme(): void {
  const theme = themeFor(mode, fix, Date.now(), systemDark.matches);
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#05090D' : '#F3F6F8');
}

/** Replaces only what changed, so focus and an open date picker survive the minute turning. */
function fill(next: Record<string, string>): void {
  for (const [name, html] of Object.entries(next)) {
    if (parts[name] === html) continue;
    const part = app.querySelector<HTMLElement>(`[data-part=${name}]`);
    if (!part) continue;
    const focused = part.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset.date : undefined;
    part.innerHTML = html;
    if (focused) part.querySelector<HTMLElement>(`[data-date="${focused}"]`)?.focus();
    parts[name] = html;
  }
}

function render(): void {
  applyTheme();
  const today = screen === 'planner' && fix ? todayAt(fix, Date.now()) : null;
  if (today) chosen ||= today;
  const frame = screen !== 'home' ? (screen === 'planner' && !today ? 'planner wrong' : screen)
    : fix ? 'today' : `locate ${finding ? 'finding' : failure ?? 'first'}`;
  const moved = frame !== shown;
  if (moved) {
    shown = frame;
    parts = {};
    if (screen === 'settings') app.innerHTML = settingsScreen(mode, offlineReady, version);
    else if (screen === 'planner') app.innerHTML = today ? plannerFrame() : wrongClockFrame();
    else if (fix) app.innerHTML = todayFrame();
    else app.innerHTML = locationScreen(finding ? 'finding' : failure ?? 'first', standalone);
  }
  if (screen === 'settings') fill({ offline: offlineText(offlineReady) });
  else if (screen === 'planner' && fix && today) {
    fill(plannerParts(fix, chosen, Date.now()));
    markDays(app, chosen, today);
    const input = app.querySelector<HTMLInputElement>('input[type=date]')!;
    if (input !== document.activeElement) input.value = chosen;
    for (const arrow of app.querySelectorAll<HTMLButtonElement>('.arrow')) {
      arrow.disabled = !moveMonth(chosen, Number(arrow.dataset.by) as -1 | 1);
    }
  } else if (screen === 'home' && fix) fill(todayParts(fix, Date.now(), note));
  focusHeading(moved);
}

function focusHeading(moved: boolean): void {
  if (moved) app.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
}

function show(next: Screen): void {
  screen = next;
  window.scrollTo(0, 0);
  render();
  if (next === 'settings') void checkOffline();
}

async function checkOffline(): Promise<void> {
  const ready = await offline.isReady();
  if (ready === offlineReady) return;
  offlineReady = ready;
  if (screen === 'settings') render();
}

async function findFix(): Promise<void> {
  const request = ++requests;
  finding = true;
  failure = null;
  note = 'finding';
  render();
  const found = await locate({
    geolocation: navigator.geolocation,
    storage,
    timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  if (request !== requests) return; // only the latest answer counts
  finding = false;
  ({ fix, note } = afterRequest(fix, found));
  failure = found.state === 'current' ? null : found.reason;
  if (found.state === 'current') void navigator.storage?.persist?.(); // ask not to be evicted
  render();
}

app.addEventListener('click', (event) => {
  const target = event.target as HTMLElement;
  if (target.matches('input[type=date]')) {
    try {
      (target as HTMLInputElement).showPicker(); // a desktop browser opens it only from its icon
    } catch { /* the phone has opened it already */ }
    return;
  }
  const button = target.closest<HTMLElement>('[data-action]');
  if (!button) return;
  const { action, by, date } = button.dataset;
  if (action === 'locate') void findFix();
  else if (action === 'settings') show('settings');
  else if (action === 'today') show('home');
  else if (action === 'planner' && fix) {
    chosen = ''; // today, once the planner knows it
    show('planner');
  } else if (action === 'month') {
    chosen = moveMonth(chosen, Number(by) as -1 | 1) ?? chosen;
    render();
  } else if (action === 'day') {
    chosen = date!;
    render();
  }
});

app.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.name === 'appearance') {
    mode = asMode(input.value);
    try {
      storage.setItem(APPEARANCE_KEY, mode);
    } catch { /* then it lasts until the app is closed */ }
    applyTheme();
  } else if (input.type === 'date' && isPlannable(input.value)) {
    chosen = input.value;
    render();
  }
});

// Timers stop while the phone sleeps, so each tick is aimed at the next minute and coming back
// redraws at once.
let timer: number | undefined;
function tick(): void {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    render();
    void checkOffline();
    tick();
  }, 60_000 - (Date.now() % 60_000) + 20);
}

function resume(): void {
  if (offline.newVersionWaiting()) {
    try {
      sessionStorage.setItem(RESUME_KEY, JSON.stringify({ screen, chosen }));
    } catch { /* then it reopens on Today */ }
    location.reload();
    return;
  }
  offline.check();
  void checkOffline();
  render();
  tick();
  if (fix || failure || finding) void findFix();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') resume();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) resume();
});
systemDark.addEventListener('change', applyTheme);

const offline = registerOffline(version, () => void checkOffline());

try {
  const kept = JSON.parse(sessionStorage.getItem(RESUME_KEY) ?? 'null');
  sessionStorage.removeItem(RESUME_KEY);
  if (kept?.screen === 'settings') screen = 'settings';
  else if (kept?.screen === 'planner' && fix && isPlannable(kept.chosen)) {
    screen = 'planner';
    chosen = kept.chosen;
  }
} catch { /* nothing kept */ }

render();
tick();
void checkOffline();
if (fix) void findFix();
