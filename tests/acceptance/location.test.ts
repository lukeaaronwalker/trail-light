// Acceptance tests for docs/stories/001-sky-engine, the saved location (AC-15 to AC-18).
// Geolocation and storage are fakes. The stored format is the build's own: damage is made by
// editing what the build itself wrote.
import { describe, expect, test } from 'vitest';
import { locate, savedFix } from '../../src/location';
import type { Fix } from '../../src/location';

const timestamp = Date.parse('2026-10-20T23:55:00Z');
const theFix: Fix = {
  latitude: 36.1, longitude: -112.1, timeZone: 'America/Phoenix', accuracyM: 25, fixedAt: new Date(timestamp),
};

function memory() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, String(value)),
  };
}

function position(latitude = 36.1, longitude = -112.1): GeolocationPosition {
  return { coords: { latitude, longitude, accuracy: 25 }, timestamp } as unknown as GeolocationPosition;
}

/** A geolocation that answers only when the test says so. */
function manual() {
  const asked: { ok: PositionCallback; fail: PositionErrorCallback }[] = [];
  const geolocation = {
    getCurrentPosition: (ok: PositionCallback, fail?: PositionErrorCallback | null) => {
      asked.push({ ok, fail: fail! });
    },
  };
  return { asked, geolocation };
}

const answering = (latitude?: number, longitude?: number) => ({
  getCurrentPosition: (ok: PositionCallback) => queueMicrotask(() => ok(position(latitude, longitude))),
});

const failing = (code: number) => ({
  getCurrentPosition: (_ok: PositionCallback, fail?: PositionErrorCallback | null) =>
    queueMicrotask(() => fail!({
      code, message: 'fake', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3,
    } as GeolocationPositionError)),
});

const phoenix = () => 'America/Phoenix';
const chicago = () => 'America/Chicago';
const failures = [[1, 'denied'], [2, 'unavailable'], [3, 'timeout']] as const;

/** Storage holding theFix, as the build writes it. */
async function withSavedFix() {
  const storage = memory();
  await locate({ geolocation: answering(), storage, timeZone: phoenix });
  return storage;
}

describe('AC-15: a new fix is returned and saved', () => { // AC-15
  test('current, saved, and readable afterwards', async () => {
    const storage = memory();
    expect(savedFix(storage)).toBeNull();
    const result = await locate({ geolocation: answering(), storage, timeZone: phoenix });
    expect(result).toEqual({ state: 'current', fix: theFix, saved: true });
    expect(savedFix(storage)).toEqual(theFix);
  });

  test('a later fix replaces the saved one', async () => {
    const storage = await withSavedFix();
    await locate({ geolocation: answering(37.75, -119.6), storage, timeZone: chicago });
    expect(savedFix(storage)).toEqual({ ...theFix, latitude: 37.75, longitude: -119.6, timeZone: 'America/Chicago' });
  });

  test('the zone is read when the fix arrives, not when it is asked for', async () => {
    const { asked, geolocation } = manual();
    let zone = 'America/Chicago';
    const pending = locate({ geolocation, storage: memory(), timeZone: () => zone });
    zone = 'America/Phoenix';
    asked[0]!.ok(position());
    expect(await pending).toEqual({ state: 'current', fix: theFix, saved: true });
  });

  test('of two pending calls, each resolves and the last to finish is stored', async () => {
    const storage = memory();
    const { asked, geolocation } = manual();
    const first = locate({ geolocation, storage, timeZone: phoenix });
    const second = locate({ geolocation, storage, timeZone: phoenix });
    asked[1]!.ok(position(37.75, -119.6));
    expect(await second).toMatchObject({ state: 'current', fix: { latitude: 37.75 } });
    asked[0]!.ok(position());
    expect(await first).toMatchObject({ state: 'current', fix: { latitude: 36.1 } });
    expect(savedFix(storage)).toEqual(theFix);
  });
});

describe('AC-16: no new fix, one saved', () => { // AC-16
  test.each(failures)('code %i resolves to the saved fix, reason %s', async (code, reason) => {
    const storage = await withSavedFix();
    const before = [...storage.items];
    const result = await locate({ geolocation: failing(code), storage, timeZone: chicago });
    expect(result).toEqual({ state: 'saved', fix: theFix, reason });
    expect([...storage.items]).toEqual(before);
  });
});

describe('AC-17: no fix at all', () => { // AC-17
  test.each(failures)('code %i resolves to none, reason %s', async (code, reason) => {
    const storage = memory();
    const result = await locate({ geolocation: failing(code), storage, timeZone: phoenix });
    expect(result).toEqual({ state: 'none', reason });
    expect(savedFix(storage)).toBeNull();
  });
});

describe("AC-18: storage that can't be trusted", () => { // AC-18
  async function expectNothingSaved(text: string) {
    const storage = { getItem: () => text, setItem: () => {} };
    expect(savedFix(storage), `saved text ${text}`).toBeNull();
    expect(await locate({ geolocation: failing(2), storage, timeZone: phoenix }))
      .toEqual({ state: 'none', reason: 'unavailable' });
  }

  /** Every copy of the stored JSON with exactly one field changed by `edit`. */
  function variants(node: unknown, edit: (holder: Record<string, unknown>, key: string) => boolean): string[] {
    const paths: string[][] = [];
    const walk = (value: unknown, path: string[]) => {
      if (typeof value !== 'object' || value === null) return;
      for (const [key, child] of Object.entries(value)) {
        paths.push([...path, key]);
        walk(child, [...path, key]);
      }
    };
    walk(node, []);
    return paths.flatMap((path) => {
      const copy = structuredClone(node) as Record<string, unknown>;
      const holder = path.slice(0, -1).reduce((at, key) => at[key] as Record<string, unknown>, copy);
      return edit(holder, path.at(-1)!) ? [JSON.stringify(copy)] : [];
    });
  }

  async function written(): Promise<unknown> {
    const values = [...(await withSavedFix()).items.values()];
    expect(values, 'one stored value').toHaveLength(1);
    return JSON.parse(values[0]!);
  }

  test.each(['', 'not json', '{"latitude":36.1', 'null', '42', '[]', '{}'])('the text %j', async (text) => {
    await expectNothingSaved(text);
  });

  test('any missing field', async () => {
    const texts = variants(await written(), (holder, key) => delete holder[key]);
    expect(texts.length).toBeGreaterThanOrEqual(5);
    for (const text of texts) await expectNothingSaved(text);
  });

  test.each([
    ['latitude 91', 36.1, 91],
    ['an unknown zone', 'America/Phoenix', 'Mars/Olympus'],
  ])('%s', async (_name, good, bad) => {
    const texts = variants(await written(), (holder, key) => {
      if (holder[key] !== good) return false;
      holder[key] = bad;
      return true;
    });
    expect(texts.length, `the stored text holds ${good}`).toBeGreaterThanOrEqual(1);
    for (const text of texts) await expectNothingSaved(text);
  });

  const broken = () => {
    throw new Error('SecurityError');
  };

  test('reading throws', async () => {
    const storage = { getItem: broken, setItem: () => {} };
    expect(savedFix(storage)).toBeNull();
    expect(await locate({ geolocation: failing(1), storage, timeZone: phoenix }))
      .toEqual({ state: 'none', reason: 'denied' });
  });

  test('writing throws: still current, not saved', async () => {
    const storage = { getItem: () => null, setItem: broken };
    expect(await locate({ geolocation: answering(), storage, timeZone: phoenix }))
      .toEqual({ state: 'current', fix: theFix, saved: false });
  });

  test('a failed write leaves the older fix stored', async () => {
    const good = await withSavedFix();
    const storage = { getItem: good.getItem, setItem: broken };
    expect(await locate({ geolocation: answering(37.75, -119.6), storage, timeZone: chicago }))
      .toMatchObject({ state: 'current', saved: false });
    expect(savedFix(storage)).toEqual(theFix);
  });
});
