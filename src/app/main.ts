// The app's state and its events: which screen is shown, the place in use, when to ask for a new one
// and when to redraw.
// Each screen is a function from state to HTML; nothing here calculates a sky or words a phrase.

import { isEntered, keepZone, locate, savedFix, savedZone, saveSpot, type FixFailure, type Spot } from '../location';
import { themeFor } from './appearance';
import './app.css';
import { zoneMisfit } from './coordinates';
import { coordinatesEdited, enterScreen, submitPlace, zoneEdited } from './enterScreen';
import { helpScreen } from './help';
import { locationScreen } from './locationScreen';
import { registerOffline } from './offline';
import { isPlannable, markDays, moveMonth, plannerFrame, plannerParts, todayAt, wrongClockFrame } from './planner';
import { choose, isPreference, loadPreferences } from './preferences';
import { offlineText, settingsScreen } from './settings';
import { phoneStorage } from './storage';
import { afterRequest, todayFrame, todayParts, type FixNote } from './today';

const RESUME_KEY = 'trail-light.resume';

type Screen = 'home' | 'planner' | 'settings' | 'enter' | 'help'; // home is Today, or the location screen without a place

const app = document.querySelector<HTMLElement>('#app')!;
const storage = phoneStorage();
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const standalone = window.matchMedia('(display-mode: standalone)').matches
  || (navigator as { standalone?: boolean }).standalone === true;
const version = document.querySelector<HTMLMetaElement>('meta[name=version]')?.content || 'dev';

let spot: Spot | null = savedFix(storage);
const preferences = loadPreferences(storage);
const phoneZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
let keptZone = savedZone(storage); // picked by hand; null follows the phone
let screen: Screen = 'home';
let helpFrom: 'home' | 'planner' = 'home'; // where Help goes back to
let chosen = ''; // the planner's date
let note: FixNote = null;
let finding = false;
let failure: FixFailure | null = null;
let offlineReady = false;
let request: AbortController | undefined; // the only one whose answer counts
let left = false; // hidden since the app was last looked at
let shown = ''; // which screen's frame is in the page
let parts: Record<string, string> = {};

function applyTheme(): void {
  const theme = themeFor(preferences.appearance, spot, Date.now(), systemDark.matches);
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

function applyHand(): void {
  document.documentElement.dataset.hand = preferences.hand;
}

function render(): void {
  applyTheme();
  const today = screen === 'planner' && spot ? todayAt(spot, Date.now()) : null;
  if (today) chosen ||= today;
  const frame = screen !== 'home' ? (screen === 'planner' && !today ? 'planner wrong' : screen)
    : spot ? 'today' : `locate ${finding ? 'finding' : failure ?? 'first'}`;
  const moved = frame !== shown;
  if (moved) {
    shown = frame;
    parts = {};
    if (screen === 'settings') app.innerHTML = settingsScreen(preferences, offlineReady, version);
    else if (screen === 'help') app.innerHTML = helpScreen(helpFrom === 'planner' ? 'Planner' : 'Today');
    else if (screen === 'enter') app.innerHTML = enterScreen(spot, keptZone, Date.now(), phoneZone());
    else if (screen === 'planner') app.innerHTML = today ? plannerFrame() : wrongClockFrame();
    else if (spot) app.innerHTML = todayFrame();
    else app.innerHTML = locationScreen(finding ? 'finding' : failure ?? 'first', standalone);
  }
  if (screen === 'settings') fill({ offline: offlineText(offlineReady) });
  else if (screen === 'planner' && spot && today) {
    fill(plannerParts(spot, chosen, Date.now()));
    markDays(app, chosen, today);
    const input = app.querySelector<HTMLInputElement>('input[type=date]')!;
    if (input !== document.activeElement) input.value = chosen;
    for (const arrow of app.querySelectorAll<HTMLButtonElement>('.arrow')) {
      arrow.disabled = !moveMonth(chosen, Number(arrow.dataset.by) as -1 | 1);
    }
  } else if (screen === 'home' && spot) {
    fill(todayParts(spot, Date.now(), note, preferences.focus));
    // Not `disabled`, which would drop the button's focus.
    app.querySelector('[data-action=locate]')!.setAttribute('aria-disabled', String(finding));
  }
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

function pickZone(zone: string | null): void {
  keptZone = zone;
  keepZone(storage, zone);
}

/** The zone for a fix: the one picked by hand, until a fix it can't belong to drops it. */
function fixZone(longitude: number): string {
  if (keptZone && !zoneMisfit(longitude, keptZone, Date.now())) return keptZone;
  if (keptZone) pickZone(null);
  return phoneZone();
}

async function findFix(): Promise<void> {
  request?.abort();
  request = new AbortController();
  finding = true;
  failure = null;
  note = 'finding';
  render();
  const found = await locate({
    geolocation: navigator.geolocation,
    storage,
    timeZone: fixZone,
    signal: request.signal,
  });
  finding = false;
  ({ spot, note } = afterRequest(spot, found));
  failure = found.state === 'current' ? null : found.reason;
  if (found.state === 'current') void navigator.storage?.persist?.(); // ask not to be evicted
  render();
}

/**
 * A typed place takes over at once, so an answer still on its way is dropped. A change of zone alone
 * leaves it coming, to arrive in the new zone.
 */
function showSubmitted({ spot: next, moved }: { spot: Spot; moved: boolean }): void {
  if (moved) {
    request?.abort();
    finding = false;
    failure = null;
  }
  // Picking the phone's own zone means following the phone again.
  pickZone(next.timeZone === phoneZone() ? null : next.timeZone);
  spot = next;
  note = saveSpot(storage, next) ? (finding ? 'finding' : null) : 'unsaved';
  show('home');
}

app.addEventListener('submit', (event) => {
  event.preventDefault();
  const submitted = submitPlace(event.target as HTMLFormElement, spot, Date.now());
  if (submitted) showSubmitted(submitted);
});

app.addEventListener('input', (event) => {
  const { name, form } = event.target as HTMLInputElement;
  if (name === 'coordinates') coordinatesEdited(form!, Date.now());
  else if (name === 'zone') zoneEdited(form!);
});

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
  if (action === 'locate') {
    if (!finding) void findFix();
  }
  else if (action === 'settings') show('settings');
  else if (action === 'today') show('home');
  else if (action === 'enter') show('enter');
  else if (action === 'help') {
    helpFrom = screen === 'planner' ? 'planner' : 'home';
    show('help');
  } else if (action === 'back') show(helpFrom);
  else if (action === 'planner' && spot) {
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
  if (isPreference(input.name)) {
    const value = input.type === 'checkbox' && !input.checked ? 'off' : input.value;
    choose(storage, preferences, input.name, value);
    applyTheme();
    applyHand();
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
  // Leaving to copy coordinates is the form's main use, and a reload would wipe it.
  if (offline.newVersionWaiting() && screen !== 'enter') {
    try {
      sessionStorage.setItem(RESUME_KEY, JSON.stringify({ screen: screen === 'help' ? helpFrom : screen, chosen, finding }));
    } catch { /* then it reopens on Today */ }
    location.reload();
    return;
  }
  offline.check();
  void checkOffline();
  render();
  tick();
  // A phone may drop a request while the app is hidden, so an unanswered one is made again, once.
  if (left && finding) void findFix();
  left = false;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') resume();
  else left = true;
});
window.addEventListener('pagehide', () => {
  left = true;
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) resume();
});
systemDark.addEventListener('change', applyTheme);

const offline = registerOffline(() => void checkOffline());

let unanswered = false; // a request the reload for a new version cut off
try {
  const kept = JSON.parse(sessionStorage.getItem(RESUME_KEY) ?? 'null');
  sessionStorage.removeItem(RESUME_KEY);
  unanswered = kept?.finding === true;
  if (kept?.screen === 'settings') screen = 'settings';
  else if (kept?.screen === 'planner' && spot && isPlannable(kept.chosen)) {
    screen = 'planner';
    chosen = kept.chosen;
  }
} catch { /* nothing kept */ }

applyHand();
render();
tick();
void checkOffline();
// A typed place stays until Update GPS is tapped.
if (unanswered || (spot && !isEntered(spot) && preferences.findOnOpen === 'on')) void findFix();
