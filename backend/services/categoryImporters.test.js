import test from 'node:test';
import assert from 'node:assert/strict';
import { mapAwinRowToEvent } from './awinEntradasService.js';
import { formatTicketmasterEvents } from './ticketmasterService.js';
import { formatDibaEvent } from './barcelonaDibaService.js';
import { formatCatalunyaAgendaEvent } from './catalunyaAgendaService.js';

test('Awin preserves purchase URL and genre separately from misleading title and venue', () => {
  const event = mapAwinRowToEvent({
    aw_product_id: 'regression-test', aw_deep_link: 'https://www.awin1.com/example',
    product_name: 'El Mago Pop', 'Tickets:genre': 'Magia',
    'Tickets:venue_name': 'Teatro del Rock', 'Tickets:event_date': '2099-11-01',
  });
  assert.equal(event.category_slug, 'arte');
  assert.equal(event.url, 'https://www.awin1.com/example');
  assert.equal(event.purchaseUrl, event.url);
  assert.equal(event.externalId, 'regression-test');
});

test('Awin can use readable category when enhanced genre is an opaque code', () => {
  const event = mapAwinRowToEvent({
    aw_product_id: 'regression-test', product_name: 'Los bancos regalan sandwicheras y chorizos',
    'Tickets:genre': '8B', category_name: 'Otras obras', 'Tickets:event_date': '2099-11-01',
  });
  assert.equal(event.category_slug, 'arte');
  assert.equal(event.subcategory_slug, 'teatro');
});

test('Ticketmaster uses primary classification, including subgenre and official segment', () => {
  const [event] = formatTicketmasterEvents([{
    id: 'tm-regression', name: 'Una carrera de risas',
    classifications: [{ segment: { name: 'Sports' } }, {
      primary: true, segment: { name: 'Arts & Theatre' }, genre: { name: 'Comedy' },
    }],
    dates: { start: { localDate: '2099-11-01' } },
  }]);
  assert.equal(event.category_slug, 'arte');
  assert.equal(event.subcategory_slug, 'comedia-monologos');
});

test('Gencat taxonomy paths take precedence over title subjects and audience', () => {
  const event = formatCatalunyaAgendaEvent({
    codi: 'gencat-regression', denominaci: 'La cuina de Rossini', data_inici: '2099-11-01',
    tags_mbits: 'agenda:ambits/musica,agenda:ambits/espectacles',
    tags_categor_es: 'agenda:categories/concerts,agenda:categories/infantil', modalitat: 'Presencial',
  });
  assert.equal(event.category_slug, 'musica');
  assert.equal(event.subcategory_slug, 'conciertos');
});

test('Diba reads nested metadata without using the venue as the event type', () => {
  const event = formatDibaEvent({
    acte_id: 'diba-regression', titol: 'Giselle', data_inici: '2099-11-01',
    tipus: { value: 'Dansa' }, adreca_nom: 'Centre de Tecnologia',
    descripcio: 'Una experiencia digital junto al restaurante.',
  });
  assert.equal(event.category_slug, 'arte');
  assert.equal(event.subcategory_slug, 'danza');
});
