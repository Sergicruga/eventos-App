import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { applyFeaturedCampaign } from './featuredCampaigns.js';
const require = createRequire(import.meta.url);
const { selectFeaturedEvents } = require('../../src/utils/featuredEvents.js');

const affiliateUrl = 'https://www.awin1.com/cread.php?awinmid=24761&awinaffid=example&ued=show';
const rawEvent = {
  id: 'entradas_awin_123', source: 'entradas_awin',
  title: 'Salta Conmigo, el show musical', date: '2026-11-06',
  category_slug: 'musica', subcategory_slug: 'conciertos',
  url: affiliateUrl, purchaseUrl: affiliateUrl,
  withinRadius: true, distance: 12,
};
const event = applyFeaturedCampaign(rawEvent);
const options = { now: Date.parse('2026-11-01T00:00:00+01:00'), hasLocation: true, radiusKm: 25 };

test('campaign corrects only the matching Awin show and preserves affiliate links', () => {
  assert.equal(event.category_slug, 'arte');
  assert.equal(event.subcategory_slug, 'musicales');
  assert.equal(event.url, affiliateUrl);
  assert.equal(event.purchaseUrl, affiliateUrl);
  assert.equal(rawEvent.category_slug, 'musica');
  assert.equal(applyFeaturedCampaign({ ...rawEvent, source: 'local' }).featured_campaign, undefined);
  assert.equal(applyFeaturedCampaign({ ...rawEvent, title: 'Otro concierto' }).featured_campaign, undefined);
});
test('starts on November 1 at Madrid midnight, not before', () => {
  assert.equal(selectFeaturedEvents([event], { ...options, now: options.now - 1 }).length, 0);
  assert.equal(selectFeaturedEvents([event], options).length, 1);
});
test('expires at December 1 Madrid midnight, even with cached campaign data', () => {
  const decemberEvent = { ...event, date: '2026-12-05' };
  const end = Date.parse('2026-12-01T00:00:00+01:00');
  assert.equal(selectFeaturedEvents([decemberEvent], { ...options, now: end - 1 }).length, 1);
  assert.equal(selectFeaturedEvents([decemberEvent], { ...options, now: end }).length, 0);
});
test('unknown location, missing distance and events outside the radius cannot be promoted', () => {
  assert.equal(selectFeaturedEvents([event], { ...options, hasLocation: false }).length, 0);
  for (const change of [{ distance: null }, { distance: 600 }, { withinRadius: false }]) {
    assert.equal(selectFeaturedEvents([{ ...event, ...change }], options).length, 0);
  }
});
test('only the next available session appears, regardless of feed ordering', () => {
  const next = { ...event, id: 'next', date: '2026-11-05' };
  const old = { ...event, id: 'old', date: '2026-10-31' };
  const featured = selectFeaturedEvents([event, old, next], options);
  assert.equal(featured.length, 1);
  assert.equal(featured[0].id, 'next');
});
test('past events, invalid campaigns and missing purchase links are hidden', () => {
  for (const change of [
    { date: '2026-10-31' }, { featured_campaign: null },
    { purchaseUrl: null, url: null }, { date: '' },
    { featured_campaign: { ...event.featured_campaign, endsAt: 'invalid' } },
  ]) assert.equal(selectFeaturedEvents([{ ...event, ...change }], options).length, 0);
});
test('a performance after November can be promoted during the sales campaign', () => {
  assert.equal(selectFeaturedEvents([{ ...event, date: '2027-01-10' }], options).length, 1);
});
