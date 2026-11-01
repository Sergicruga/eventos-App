// Lifecycle-independent checker, also tested without a native device.
const { safeStoreUrl } = require('../../backend/shared/appUpdatePolicy.cjs');
function createUpdateChecker({ readPolicy, onPolicy, onError = () => {}, now = Date.now,
  intervalMs = 300000, retryMs = 30000 }) {
  let inFlight = false;
  let disposed = false;
  let nextCheck = 0;
  let controller;
  return {
    async check({ force = false } = {}) {
      if (disposed || inFlight || (!force && now() < nextCheck)) return;
      inFlight = true;
      controller = new AbortController();
      try {
        const policy = await readPolicy(controller.signal);
        if (disposed) return;
        await onPolicy(policy);
        nextCheck = now() + intervalMs;
      } catch (error) {
        nextCheck = now() + retryMs;
        if (!disposed) onError(error);
      } finally { inFlight = false; }
    },
    dispose() { disposed = true; controller?.abort(); },
  };
}
async function readUpdatePolicy(apiUrl, installedCode, signal, fetchImpl = fetch) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) controller.abort();
  const timeout = setTimeout(abort, 8000);
  try {
    const url = `${apiUrl.replace(/\/$/, '')}/app-version?platform=android&installedVersionCode=${installedCode}&_=${Date.now()}`;
    const response = await fetchImpl(url, { signal: controller.signal, headers: { 'Cache-Control': 'no-cache' } });
    if (!response.ok) throw new Error('No se pudo consultar la versión publicada.');
    return await response.json();
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}
async function openUpdateStore(applicationId, storeUrl, linking) {
  try { await linking.openURL(`market://details?id=${encodeURIComponent(applicationId)}`); }
  catch { await linking.openURL(safeStoreUrl(storeUrl, applicationId)); }
}
module.exports = { createUpdateChecker, readUpdatePolicy, openUpdateStore };
