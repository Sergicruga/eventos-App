// Shared with the app; keep this dependency inside backend for Render rootDir.
// Date-only comparisons avoid UTC conversions moving a chosen holiday by one day.
function isDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function localToday(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
function validateDateRange(startDate, endDate) {
  if (!startDate && !endDate) return true;
  return isDateKey(startDate) && isDateKey(endDate) && startDate <= endDate;
}
function filterEventsByDateRange(events, { startDate = '', endDate = '' } = {}) {
  if (!validateDateRange(startDate, endDate)) return [];
  if (!startDate && !endDate) return events;
  return events.filter((event) => {
    const key = (value) => value instanceof Date && Number.isFinite(value.getTime())
      ? value.toISOString().slice(0, 10) : String(value || '').slice(0, 10);
    const start = key(event.date || event.event_at || event.startsAt);
    const end = key(event.endDate || event.end_date || start);
    if (!isDateKey(start)) return false;
    const lastDay = isDateKey(end) && end >= start ? end : start;
    return lastDay >= startDate && (!endDate || start <= endDate);
  });
}
function validCoordinates(coords) {
  return coords?.latitude != null && coords?.longitude != null
    && String(coords.latitude).trim() !== '' && String(coords.longitude).trim() !== ''
    && Number.isFinite(Number(coords.latitude)) && Number.isFinite(Number(coords.longitude))
    && Math.abs(Number(coords.latitude)) <= 90 && Math.abs(Number(coords.longitude)) <= 180;
}
function getSearchLocation(deviceCoords, deviceCity, destination) {
  return destination && validCoordinates(destination)
    ? { coords: { latitude: Number(destination.latitude), longitude: Number(destination.longitude) }, city: destination.city }
    : { coords: deviceCoords, city: deviceCity };
}
function calculateDistance(lat1, lon1, lat2, lon2) {
  const rad = (degrees) => degrees * Math.PI / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}
function filterEventsByRadius(events = [], coords, radius = 25, city = '') {
  if (!validCoordinates(coords)) return [];
  const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return events.map((event) => {
    if (validCoordinates(event)) {
      const distance = calculateDistance(coords.latitude, coords.longitude, event.latitude, event.longitude);
      return { ...event, distance, withinRadius: distance <= Number(radius) };
    }
    const sameCity = normalize(city) && (event.city ? normalize(event.city) === normalize(city) : normalize(event.location).includes(normalize(city)));
    return { ...event, distance: null, withinRadius: Boolean(event.type === 'api' && sameCity) };
  }).filter((event) => event.withinRadius)
    .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
}
function countDistinctDiscoveryEvents(events) {
  const keys = events.map((event) => {
    if (event.type === 'api' || ['ticketmaster', 'atrapalo', 'entradas_awin'].includes(event.source)) {
      return String(event.title || '').toLowerCase().split('|')[0].trim()
        .replace(/\b(vip|ga|general admission|packages|package|tickets?|presale|early\s?bird)\b/g, '')
        .replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
    }
    return `${event.type}-${event.id}`;
  });
  return new Set(keys).size;
}
module.exports = { isDateKey, localToday, validateDateRange, filterEventsByDateRange, validCoordinates, getSearchLocation, calculateDistance, filterEventsByRadius, countDistinctDiscoveryEvents };
