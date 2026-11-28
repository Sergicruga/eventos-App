export const isExpoPushToken = (token) => typeof token === 'string'
  && /^(?:Exponent|Expo)PushToken\[[^\]]+\]$/.test(token);

// A ticket means Expo accepted a message, not that the phone displayed it.
export function createExpoPushService({ fetchImpl = fetch, logger = console,
  accessToken = process.env.EXPO_ACCESS_TOKEN, now = Date.now, onUnregistered = async () => {} } = {}) {
  const pending = new Map();
  let checking = false;
  const headers = { Accept: 'application/json', 'Content-Type': 'application/json',
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) };
  async function send({ to, title, body, data = {} }) {
    if (!isExpoPushToken(to)) return { accepted: false, error: 'InvalidPushToken' };
    try {
      const res = await fetchImpl('https://exp.host/--/api/v2/push/send', {
        method: 'POST', headers, signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ to, title, body, data, sound: 'default', channelId: 'default', priority: 'high' }),
      });
      const json = await res.json();
      const ticket = Array.isArray(json?.data) ? json.data[0] : json?.data;
      if (!res.ok || ticket?.status !== 'ok' || !ticket?.id) {
        const error = ticket?.details?.error || json?.errors?.[0]?.code || `ExpoHTTP${res.status}`;
        logger.warn('[push] ticket rechazado', { error, httpStatus: res.status, type: data.type });
        if (error === 'DeviceNotRegistered') await onUnregistered(to);
        return { accepted: false, error };
      }
      if (pending.size < 500) pending.set(ticket.id, { to, createdAt: now(), type: data.type });
      else logger.warn('[push] cola de recibos llena; no se comprobará este recibo');
      logger.log('[push] aceptada por Expo, pendiente de recibo', { ticketId: ticket.id, type: data.type });
      return { accepted: true, ticketId: ticket.id };
    } catch (error) {
      logger.warn('[push] fallo de transporte', { error: error.name });
      return { accepted: false, error: 'PushTransportError' };
    }
  }
  async function checkReceipts() {
    if (checking) return;
    const timestamp = now();
    for (const [id, item] of pending) {
      if (timestamp - item.createdAt > 60 * 60 * 1000) {
        pending.delete(id); logger.warn('[push] recibo no disponible tras una hora', { ticketId: id });
      }
    }
    const ids = [...pending].filter(([, item]) => timestamp - item.createdAt >= 15 * 60 * 1000)
      .map(([id]) => id).slice(0, 300);
    if (!ids.length) return;
    checking = true;
    try {
      const res = await fetchImpl('https://exp.host/--/api/v2/push/getReceipts', {
        method: 'POST', headers, signal: AbortSignal.timeout(10000), body: JSON.stringify({ ids }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      for (const id of ids) {
        const receipt = json?.data?.[id];
        if (!receipt) continue;
        const item = pending.get(id);
        pending.delete(id);
        if (receipt.status === 'ok') logger.log('[push] recibo aceptado por FCM/APNs', { ticketId: id });
        else {
          const error = receipt.details?.error || 'UnknownReceiptError';
          logger.warn('[push] error de entrega', { ticketId: id, error, type: item.type });
          if (error === 'DeviceNotRegistered') await onUnregistered(item.to);
        }
      }
    } catch (error) { logger.warn('[push] no se pudieron consultar recibos', { error: error.name }); }
    finally { checking = false; }
  }
  return { send, checkReceipts };
}
