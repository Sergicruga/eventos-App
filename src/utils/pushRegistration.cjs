// Retry independently of Home mounting. No token contents in logs.
function startPushRegistration({ register, onError = () => {}, setTimer = setTimeout, clearTimer = clearTimeout }) {
  let stopped = false, pending = null, timer = null, attempt = 0;
  function refresh() {
    if (stopped) return Promise.resolve();
    if (pending) return pending;
    if (timer) { clearTimer(timer); timer = null; }
    pending = Promise.resolve().then(register).then((token) => {
      if (!stopped && token) attempt = 0;
    }).catch((error) => {
      if (stopped) return;
      onError(error);
      const delay = [5000, 15000, 60000][attempt++];
      if (delay) timer = setTimer(refresh, delay);
    }).finally(() => { pending = null; });
    return pending;
  }
  return { refresh, stop() { stopped = true; if (timer) clearTimer(timer); } };
}
module.exports = { startPushRegistration };
