// Receives the existing radius-filtered list. Fail closed if location is unknown.
function selectFeaturedEvents(events, { now = Date.now(), hasLocation = false, radiusKm = 25 } = {}) {
  if (!hasLocation || !Number.isFinite(now)) return [];
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(now));
  const dateParts = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const today = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
  const groups = new Map();
  for (const event of events || []) {
    const campaign = event.featured_campaign;
    if (!campaign?.id || event.source !== 'entradas_awin') continue;
    if (!(now >= Date.parse(campaign.startsAt) && now < Date.parse(campaign.endsAt))) continue;
    if (event.withinRadius !== true || !Number.isFinite(event.distance) || event.distance > radiusKm) continue;
    const url = event.purchaseUrl || event.url;
    if (typeof url !== 'string' || !/^https:\/\//i.test(url)) continue;
    // Madrid calendar day, independent of device/server timezone.
    const date = String(event.date || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today) continue;
    const previous = groups.get(campaign.id);
    if (!previous || date < String(previous.date).slice(0, 10)) groups.set(campaign.id, event);
  }
  return [...groups.values()].sort((a, b) =>
    (b.featured_campaign.priority || 0) - (a.featured_campaign.priority || 0));
}

module.exports = { selectFeaturedEvents };
