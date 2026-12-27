// The page's side of the service worker: register it, say whether this version is saved for no
// signal, ask for a newer version, and notice when one has taken over.

export function registerOffline(version: string, onChange: () => void) {
  const worker = import.meta.env.PROD ? navigator.serviceWorker : undefined;
  if (!worker) return { newVersionWaiting: () => false, check: () => {}, isReady: async () => false };

  let replaced = false;
  let controlled = !!worker.controller;
  worker.addEventListener('controllerchange', () => {
    replaced ||= controlled; // the first worker taking charge replaces nothing
    controlled = true;
    onChange();
  });
  let registration: ServiceWorkerRegistration | undefined;
  const register = () => worker.register('./sw.js', { updateViaCache: 'none' }).then((made) => {
    registration = made;
    return made.update();
  }).catch(() => { /* no signal, so not "ready" yet */ });
  /** Asks for a newer version, or again for the first one if its download failed. */
  const check = () => {
    if (registration?.active) registration.update().catch(() => { /* the saved version stays */ });
    else void register();
  };
  void register();
  void worker.ready.then(onChange);
  window.addEventListener('online', check);

  /** Whether a reopening with no signal would work: the phone may have emptied the cache since. */
  const isReady = async () => {
    const active = registration?.active ?? (await worker.getRegistration())?.active;
    if (!active) return false;
    if (replaced) return true; // a newer version is in only once all of it is saved
    const name = `trail-light ${new URL('./', location.href).href} ${version}`;
    return await caches.has(name) && !!await (await caches.open(name)).match('./');
  };
  return { newVersionWaiting: () => replaced, check, isReady };
}
