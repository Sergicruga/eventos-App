import test from 'node:test';
import assert from 'node:assert/strict';
import { createDestinationSearch } from './destinationSearchService.js';
import search from '../shared/eventSearch.cjs';
import { filterAwinEvents } from './awinEntradasService.js';
import { fetchTicketmasterEventsByCity } from './ticketmasterService.js';
import express from 'express';
import { createServer } from 'node:http';
import { createDestinationRouter } from '../routes/destinationSearch.js';

const { getSearchLocation, filterEventsByDateRange, filterEventsByRadius, validateDateRange, validCoordinates } = search;
const malaga = { city: 'Málaga', latitude: 36.7197, longitude: -4.4200 };
const barcelona = { latitude: 41.3874, longitude: 2.1686 };
test('category counters collapse multiple sessions just like the displayed cards', () => {
  assert.equal(search.countDistinctDiscoveryEvents([
    { type: 'api', title: 'Show musical', date: '2026-12-12' },
    { type: 'api', title: 'Show musical | VIP', date: '2026-12-13' },
    { type: 'api', title: 'Otro espectáculo', date: '2026-12-14' },
  ]), 2);
});

test('manual destination never overwrites GPS, and returning restores it', () => {
  const location = getSearchLocation(barcelona, 'Barcelona', malaga);
  assert.equal(location.city, 'Málaga');
  assert.equal(location.coords.latitude, malaga.latitude);
  assert.deepEqual(barcelona, { latitude: 41.3874, longitude: 2.1686 });
  assert.equal(getSearchLocation(barcelona, 'Barcelona', null).city, 'Barcelona');
  assert.equal(getSearchLocation(null, null, malaga).city, 'Málaga');
});
test('no GPS or destination shows no unrelated events; zero longitude is valid', () => {
  assert.deepEqual(filterEventsByRadius([{ id: 1 }], null), []);
  assert.ok(validCoordinates({ latitude: 40, longitude: 0 }));
  assert.equal(validCoordinates({ latitude: '', longitude: '' }), false);
  assert.equal(validCoordinates({ latitude: 95, longitude: 0 }), false);
});
test('radius and inclusive dates use the destination, not the phone location', () => {
  const events = [
    { id: 'malaga', ...malaga, date: '2026-12-12' },
    { id: 'bcn', ...barcelona, date: '2026-12-12' },
    { id: 'outside-date', ...malaga, date: '2026-12-19' },
    { id: 'last-day', ...malaga, date: '2026-12-18' },
  ];
  const selected = getSearchLocation(barcelona, 'Barcelona', malaga);
  const filtered = filterEventsByDateRange(filterEventsByRadius(events, selected.coords, 25, selected.city), { startDate: '2026-12-12', endDate: '2026-12-18' });
  assert.deepEqual(filtered.map((e) => e.id), ['malaga', 'last-day']);
});
test('multi-day events overlap a trip, invalid dates and reversed ranges are rejected', () => {
  assert.equal(validateDateRange('2026-02-29', '2026-03-02'), false);
  assert.equal(validateDateRange('2026-12-18', '2026-12-12'), false);
  assert.equal(validateDateRange('2026-12-12', ''), false);
  assert.equal(validateDateRange('', ''), true);
  const events = [{ id: 1, date: '2026-12-01', endDate: '2026-12-20' }, { id: 2, date: '2026-12-21' }];
  assert.deepEqual(filterEventsByDateRange(events, { startDate: '2026-12-12', endDate: '2026-12-18' }).map((e) => e.id), [1]);
});
test('local PostgreSQL Date objects are filtered before JSON serialization', () => {
  const events = [{ id: 'local', event_at: new Date('2026-12-12T20:00:00Z') }];
  assert.equal(filterEventsByDateRange(events, { startDate: '2026-12-12', endDate: '2026-12-18' }).length, 1);
});
test('Awin date filtering happens before the event limit, not after', () => {
  const events = Array.from({ length: 400 }, (_, i) => ({ id: i, ...malaga, date: '2026-11-01' }));
  events.push({ id: 'holiday', ...malaga, date: '2026-12-12' });
  const result = filterAwinEvents(events, { userCoords: malaga, startDate: '2026-12-12', endDate: '2026-12-18' });
  assert.deepEqual(result.map((e) => e.id), ['holiday']);
});
test('CartoCiudad search resolves selected ID and never trusts candidate 0,0 placeholders', async () => {
  let calls = 0;
  const population = { id: '100020317', type: 'poblacion', poblacion: 'Málaga', province: 'Málaga', lat: 0, lng: 0 };
  const service = createDestinationSearch({ fetchImpl: async (url) => {
    calls++;
    return { ok: true, json: async () => url.pathname.endsWith('/candidates')
      ? [population, { ...population, id: '29067', type: 'Municipio' }, { ...population, id: '12', type: 'callejero' }]
      : { ...population, lat: 36.7197, lng: -4.4200 } };
  } });
  const [first, second] = await Promise.all([service.search('Málaga'), service.search('Málaga')]);
  assert.deepEqual(first, second);
  assert.equal(calls, 1);
  assert.equal(first.length, 1);
  assert.equal(first[0].type, 'poblacion');
  assert.equal(first[0].latitude, undefined);
  const resolved = await service.resolve(first[0].id, first[0].type);
  assert.equal(resolved.latitude, 36.7197);
  assert.equal(resolved.attribution, 'CC BY 4.0 www.scne.es/productos.html#CartoCiudad');
  await service.resolve(first[0].id, first[0].type);
  assert.equal(calls, 2);
});
test('malformed queries are rejected without fetching and provider errors can be retried', async () => {
  let calls = 0;
  const service = createDestinationSearch({ fetchImpl: async () => { calls++; return { ok: false }; } });
  await assert.rejects(service.search('ab'), RangeError);
  await assert.rejects(service.resolve('https://evil.invalid', 'municipio'), RangeError);
  assert.equal(calls, 0);
  await assert.rejects(service.search('Málaga'));
  await assert.rejects(service.search('Málaga'));
  assert.equal(calls, 2);
});
test('unresolved or mismatching coordinates are not accepted as a destination', async () => {
  const service = createDestinationSearch({ fetchImpl: async () => ({ ok: true, json: async () => ({ id: '1', type: 'poblacion', poblacion: 'Málaga', lat: 0, lng: 0 }) }) });
  await assert.rejects(service.resolve('1', 'poblacion'));
});
test('Ticketmaster receives holiday dates, and distinct ranges do not share a cached list', async () => {
  const originalFetch = globalThis.fetch;
  const oldKey = process.env.TICKETMASTER_API_KEY;
  process.env.TICKETMASTER_API_KEY = 'test-only';
  const calls = [];
  globalThis.fetch = async (url) => { calls.push(new URL(url)); return { ok: true, json: async () => ({}) }; };
  try {
    await fetchTicketmasterEventsByCity('Malaga-date-regression', 80, { startDate: '2026-12-12', endDate: '2026-12-18' });
    await fetchTicketmasterEventsByCity('Malaga-date-regression', 80, { startDate: '2027-01-12', endDate: '2027-01-18' });
    assert.equal(calls.length, 2);
    assert.equal(calls[0].searchParams.get('localStartEndDateTime'), '2026-12-12T00:00:00,2026-12-18T23:59:59');
  } finally {
    globalThis.fetch = originalFetch;
    if (oldKey === undefined) delete process.env.TICKETMASTER_API_KEY; else process.env.TICKETMASTER_API_KEY = oldKey;
  }
});
test('HTTP destinations expose validated results, input errors and rate limiting without a database', async () => {
  const service = createDestinationSearch({ fetchImpl: async () => ({ ok: true, json: async () => [
    { id: '1', type: 'poblacion', poblacion: 'Málaga', province: 'Málaga' },
  ] }) });
  const app = express();
  app.use('/locations', createDestinationRouter(service));
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/locations`;
  try {
    const success = await fetch(`${base}/search?q=Malaga`);
    assert.equal(success.status, 200);
    assert.equal((await success.json())[0].city, 'Málaga');
    assert.equal((await fetch(`${base}/search?q=ab`)).status, 400);
    assert.equal((await fetch(`${base}/resolve?id=1&type=street`)).status, 400);
    let last;
    for (let i = 0; i < 31; i++) last = await fetch(`${base}/search?q=Malaga`);
    assert.equal(last.status, 429);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
