function normalize(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function searchEvents(events, query) {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  return events.filter(e => {
    const text = normalize([e.title, e.artist, e.primary_artist, e.location,
      e.venue_name, e.venueName, e.city].join(' '));
    return words.every(word => text.includes(word));
  });
}

module.exports = { searchEvents };
