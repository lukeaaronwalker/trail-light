// The page's side of the service worker: register it, say when the app is saved for no signal,
// ask for a newer version, and notice when one has taken over.

export function registerOffline(onReady: () => void) {
  const worker = import.meta.env.PROD ? navigator.serviceWorker : undefined;
  if (!worker) return { newVersionWaiting: () => false, checkForUpdate: () => {} };

  let replaced = false;
  let controlled = !!worker.controller;
  worker.addEventListener('controllerchange', () => {
    replaced ||= controlled; // the first worker taking charge replaces nothing
    controlled = true;
  });
  let registration: ServiceWorkerRegistration | undefined;
  const checkForUpdate = () => {
    registration?.update().catch(() => { /* no signal: the saved version stays */ });
  };
  worker.register('./sw.js', { updateViaCache: 'none' }).then((made) => {
    registration = made;
    checkForUpdate();
  }, () => { /* no worker, so never "ready" */ });
  void worker.ready.then(onReady);
  return { newVersionWaiting: () => replaced, checkForUpdate };
}
