// The service worker: keeps one whole version of the app on the phone and serves only that, so it
// opens with no signal and a half-downloaded version never replaces a working one. It caches
// nothing it meets along the way; the build writes the list of files. A cache the phone has emptied
// is filled again, when the page asks, by the same checked download.

import { fetchVersion } from './fetchVersion';

declare const __BUILD__: { version: string; files: string[] };

// The DOM's types don't cover a worker's global scope, so the few things used are named here.
interface Waited extends Event { waitUntil(done: Promise<unknown>): void }
interface Fetched extends Event { request: Request; respondWith(response: Promise<Response>): void }
interface Asked extends Waited { data: unknown; ports: MessagePort[] }
const scope = self as unknown as {
  registration: { scope: string };
  clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'install' | 'activate', listener: (event: Waited) => void): void;
  addEventListener(type: 'fetch', listener: (event: Fetched) => void): void;
  addEventListener(type: 'message', listener: (event: Asked) => void): void;
};

const { version, files } = __BUILD__;
const prefix = `trail-light ${scope.registration.scope} `; // other copies on this site keep theirs
const name = prefix + version;

/** Downloads this version, past the browser's own cache, and keeps it only if all of it is right. */
async function fill(): Promise<void> {
  // A download left hanging by a dying signal would hold up every later try, so it is given up. The
  // limit is long because a slow connection that is still moving must be let finish.
  const got = await fetchVersion(files, version, (file) =>
    fetch(new Request(file, { cache: 'reload', signal: AbortSignal.timeout(120_000) })));
  const cache = await caches.open(name);
  for (const [file, response] of got) await cache.put(file, response);
}

scope.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    try {
      await fill();
    } catch (error) {
      await caches.delete(name);
      throw error;
    }
    await scope.skipWaiting();
  })());
});

scope.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter((key) => key.startsWith(prefix) && key !== name);
    await Promise.all(old.map((key) => caches.delete(key)));
    await scope.clients.claim();
  })());
});

scope.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(name);
    const saved = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true, ignoreVary: true });
    return saved ?? fetch(request);
  })());
});

async function isComplete(): Promise<boolean> {
  if (!(await caches.has(name))) return false;
  const cache = await caches.open(name);
  const found = await Promise.all(files.map((file) => cache.match(file, { ignoreVary: true })));
  return found.every(Boolean);
}

// The page asks whether this version is all saved, and can ask for what the phone has emptied.
let filling: Promise<void> | null = null;

scope.addEventListener('message', (event) => {
  event.waitUntil((async () => {
    if (event.data === 'fill' && !(await isComplete())) {
      filling ??= fill().finally(() => { filling = null; });
      await filling.catch(() => { /* no signal, or the server has moved on: asked again on return */ });
    }
    event.ports[0]?.postMessage(await isComplete());
  })());
});
