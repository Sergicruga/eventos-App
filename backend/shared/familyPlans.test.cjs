const test = require('node:test');
const assert = require('node:assert/strict');
const { isFamilyPlan, hasFamilyAudience, countFamilyPlans, MIN_FAMILY_PLANS } = require('./familyPlans.cjs');
const { filterEventsByRadius, filterEventsByDateRange } = require('./eventSearch.cjs');

test('finds explicit formats in Spanish and Catalan without changing main categories', () => {
  const examples = [
    { title: 'Pintamúsica', category_slug: 'arte', description: '<b>Teatro infantil</b>' },
    { title: 'Contacontes a la biblioteca', category_slug: 'educacion' },
    { title: 'Trencanous', description: 'Espectacle per a tota la família' },
    { title: 'El Monstre de Colors', genre: 'Teatro infantil' },
    { title: 'La gata Lluna', subcategory_slug: 'familia' },
    { title: 'Concert al parc', family_friendly: true, category_slug: 'musica' },
  ];
  for (const event of examples) {
    assert.equal(isFamilyPlan(event), true, event.title);
  }
  assert.equal(examples[0].category_slug, 'arte');
  assert.equal(examples[5].category_slug, 'musica');
});

test('does not mistake age limits, venue names or themes about families for audience', () => {
  for (const event of [
    { title: 'Concierto', description: 'Entrada a partir de 16 años' },
    { title: 'La familia', description: 'Drama sobre una familia' },
    { title: 'Fútbol infantil: resultados', location: 'Parque Kids' },
    { title: 'Comedia', genre: 'Family', description: 'Solo para adultos' },
    { title: 'Rock', family_friendly: 'false' },
  ]) assert.equal(isFamilyPlan(event), false, event.title);
});

test('accepts exact audience labels in provider taxonomies', () => {
  assert.equal(hasFamilyAudience(['agenda:categories/concerts,agenda:categories/infantil']), true);
  assert.equal(hasFamilyAudience(['Arts & Theatre', 'Infantil i familiar']), true);
  assert.equal(hasFamilyAudience(['Història de la família', 'Rock']), false);
});

test('counts distinct plans only after applying the active radius and dates', () => {
  const coords = { latitude: 41.45, longitude: 2.24 };
  const near = { ...coords, date: '2026-11-20', type: 'api', family_friendly: true };
  const events = [
    { ...near, title: 'Pintamúsica' },
    { ...near, title: 'Pintamúsica | VIP' },
    { ...near, title: 'El Monstre de Colors' },
    { ...near, title: 'Fuera del radio', latitude: 40.42, longitude: -3.7 },
    { ...near, title: 'Fuera de fechas', date: '2026-12-20' },
    { ...near, title: 'Concierto', family_friendly: false },
  ];
  const selected = () => filterEventsByDateRange(filterEventsByRadius(events, coords, 25), {
    startDate: '2026-11-07', endDate: '2026-12-07',
  });
  assert.equal(countFamilyPlans(selected()), 2);
  assert.ok(countFamilyPlans(selected()) < MIN_FAMILY_PLANS);
  events.push({ ...near, title: 'La gata Lluna' });
  assert.equal(countFamilyPlans(selected()), MIN_FAMILY_PLANS);
});
