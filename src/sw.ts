// The service worker: keeps one whole version of the app on the phone and serves only that, so it
// opens with no signal and a half-downloaded version never replaces a working one. It caches
// nothing it meets along the way; the build writes the list of files. A cache the phone has emptied
// is filled again by the same checked download.

import { fetchVersion } from './fetchVersion';

declare const __BUILD__: { version: string; files: string[] };

// The DOM's types don't cover a worker's global scope, so the few things used are named here.
interface Waited extends Event { waitUntil(done: Promise<unknown>): void }
interface Fetched extends Waited { request: Request; respondWith(response: Promise<Response>): void }
const scope = self as unknown as {
  registration: { scope: string };
  clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'install' | 'activate', listener: (event: Waited) => void): void;
  addEventListener(type: 'fetch', listener: (event: Fetched) => void): void;
};

const { version, files } = __BUILD__;
const prefix = `trail-light ${scope.registration.scope} `; // other copies on this site keep theirs
const name = prefix + version;

/** Downloads this version, past the browser's own cache, and keeps it only if all of it is right. */
async function fill(): Promise<void> {
  const got = await fetchVersion(files, version, (file) => fetch(new Request(file, { cache: 'reload' })));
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

let refilling: Promise<void> | null = null;

scope.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope.registration.scope)) return;
  const wanted = request.mode === 'navigate' ? './' : request.url;
  const listed = files.some((file) => new URL(file, scope.registration.scope).href === new URL(wanted, scope.registration.scope).href);
  const saved = caches.open(name).then((cache) => cache.match(wanted, { ignoreSearch: true, ignoreVary: true }));
  event.respondWith(saved.then((found) => found ?? fetch(request)));
  // One of the version's own files is missing, so the phone has emptied the cache.
  event.waitUntil(saved.then(async (found) => {
    if (found || !listed) return;
    refilling ??= fill().finally(() => { refilling = null; });
    await refilling.catch(() => { /* the server has moved on, or there is no signal */ });
  }));
});
