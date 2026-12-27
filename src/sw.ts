// The service worker: keeps one whole version of the app on the phone and serves only that, so it
// opens with no signal and a half-downloaded version never replaces a working one. It caches
// nothing it meets along the way; the build writes the list of files.

export {}; // a module, so its names are its own

declare const __BUILD__: { version: string; files: string[] };

// The DOM's types don't cover a worker's global scope, so the few things used are named here.
interface Waited extends Event { waitUntil(done: Promise<unknown>): void }
interface Fetched extends Event { request: Request; respondWith(response: Promise<Response>): void }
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

scope.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(name);
    try {
      // All or nothing, and past the browser's own cache, which may hold the last version.
      await cache.addAll(files.map((file) => new Request(file, { cache: 'reload' })));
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
