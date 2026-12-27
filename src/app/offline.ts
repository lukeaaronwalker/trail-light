// The page's side of the service worker: register it, say whether this version is saved for no
// signal, ask for a newer version, and notice when one has taken over.

export function registerOffline(onChange: () => void) {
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
  /** Whether the worker in charge has all its files; 'fill' has it fetch any the phone emptied. */
  const ask = async (question: 'whole' | 'fill'): Promise<boolean> => {
    const active = (await worker.getRegistration())?.active;
    if (!active) return false;
    return new Promise((resolve) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = ({ data }) => resolve(data === true);
      active.postMessage(question, [port2]);
    });
  };
  const refill = () => { void ask('fill').then(onChange); };
  const register = () => worker.register('./sw.js', { updateViaCache: 'none' }).then((made) => {
    registration = made;
    return made.update();
  }).catch(() => { /* no signal, so not "ready" yet */ });
  /** Asks for a newer version, and again for any of this one that is not saved. */
  const check = () => {
    if (!registration?.active) {
      void register();
      return;
    }
    registration.update().catch(() => { /* the saved version stays */ });
    refill();
  };
  void register();
  void worker.ready.then(refill);
  window.addEventListener('online', check);

  return { newVersionWaiting: () => replaced, check, isReady: () => ask('whole') };
}
