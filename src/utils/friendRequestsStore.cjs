// Shared by the tab badge and Amigos; independent of push permission/delivery.
function createFriendRequestsStore({ fetchImpl, baseUrl, userId, token, onChange }) {
  let stopped = false, pending = null, controller = null, requests = [];
  const notify = (extra = {}) => { if (!stopped) onChange({ requests, ...extra }); };
  function refresh() {
    if (stopped) return Promise.resolve();
    if (pending) return pending;
    controller = new AbortController();
    const timer = setTimeout(() => controller?.abort(), 10000);
    notify({ loading: true, error: '' });
    pending = Promise.resolve().then(async () => {
      try {
        const res = await fetchImpl(`${baseUrl}/users/${userId}/friend-requests`, {
          headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
        });
        if (!res.ok) throw new Error('No se han podido actualizar las solicitudes.');
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error('Respuesta de solicitudes no válida.');
        if (stopped) return;
        requests = [...new Map(data.filter((r) => r?.id != null &&
          (r.receiver_id == null || String(r.receiver_id) === String(userId)))
          .map((r) => [String(r.id), r])).values()];
        notify({ loading: false, error: '' });
      } catch (e) {
        notify({ loading: false, error: e.message }); // Keep the last valid count on network errors.
      } finally { clearTimeout(timer); pending = null; controller = null; }
    });
    return pending;
  }
  return { refresh, stop() { stopped = true; controller?.abort(); } };
}
const friendRequestsBadge = (count) => count > 99 ? '99+' : count > 0 ? count : undefined;
module.exports = { createFriendRequestsStore, friendRequestsBadge };
