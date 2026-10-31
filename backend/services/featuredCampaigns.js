// Campaign dates are purchase-promotion dates, not performance dates.
// Keep the affiliate URL supplied by Awin; never replace it with an artist URL.
export const FEATURED_CAMPAIGNS = [
  {
    id: 'salta-conmigo-noviembre-2026',
    source: 'entradas_awin',
    titlePattern: /^salta conmigo(?:\b)/,
    startsAt: '2026-11-01T00:00:00+01:00',
    endsAt: '2026-12-01T00:00:00+01:00',
    label: 'Promocionado',
    priority: 100,
    category: {
      category_slug: 'arte',
      category_name: 'Arte',
      subcategory_slug: 'musicales',
      subcategory_name: 'Musicales',
    },
  },
];

export function applyFeaturedCampaign(event) {
  const title = String(event.title || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const campaign = FEATURED_CAMPAIGNS.find((item) =>
    event.source === item.source && item.titlePattern.test(title));
  if (!campaign) return event;
  const { id, startsAt, endsAt, label, priority } = campaign;
  return {
    ...event,
    ...campaign.category,
    featured_campaign: { id, startsAt, endsAt, label, priority },
  };
}
