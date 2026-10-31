import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryFromText } from './categoryUtils.js';

const cases = [
  ['El Mago Pop', { genre: 'Magia' }, 'arte', 'arte-otros'],
  ['Divididos', { genre: 'Pop & Rock' }, 'musica', 'conciertos'],
  ['Branford Marsalis - 58 Festival de Jazz de Barcelona', { genre: 'Música clásica' }, 'musica', 'festivales'],
  ['Leo Maiello "YO, sin culpa"', { genre: 'Otros Shows' }, 'arte', 'arte-otros'],
  ['Fat Freddy’s Drop', { genre: 'Hip-hop & Funk', description: 'Toda una carrera de éxitos en el teatro.' }, 'musica', 'conciertos'],
  ['Mir Nicolás', { genre: 'Pop & Rock', description: 'Sala de deportes con barra de tapas' }, 'musica', 'conciertos'],
  ['NWE | Wrestling Legends Tour', { segment: 'Sports', genre: 'Wrestling' }, 'deportes', 'deportes-otros'],
  ['Una carrera de risas', { genre: 'Comedia' }, 'arte', 'comedia-monologos'],
  ['Giselle', { genre: 'Ballet', description: 'Una experiencia digital en La Factoria Cultural' }, 'arte', 'danza'],
  ['Exposició "Otto Cavalcanti"', { description: 'La Factoria Cultural. Arte digital y tecnología.' }, 'arte', 'exposiciones'],
  ['Exposició "La casa de arena"', { description: 'Con vino y tapas junto al museo.' }, 'arte', 'exposiciones'],
  ['Exposición sobre la historia del fútbol', {}, 'arte', 'exposiciones'],
  ['Documental sobre el rock', {}, 'cine', 'documentales'],
  ['Ópera & Zarzuela Dreams', {}, 'musica', 'clasica-opera'],
  ['Salta Conmigo, el show musical', { genre: 'Musicales', description: 'DJ y barras dentro de la carpa' }, 'arte', 'teatro'],
  ['Lumière', { categories: 'agenda:categories/teatre,agenda:categories/infantil' }, 'arte', 'teatro'],
  ['La cuina de Rossini', { categories: 'agenda:categories/concerts,agenda:categories/infantil', segment: 'Music' }, 'musica', 'conciertos'],
  ['Otras historias', { categories: [{ name: 'Monólogos' }] }, 'arte', 'comedia-monologos'],
  ['Monólogo de humor', { categories: 'Teatro' }, 'arte', 'comedia-monologos'],
  ['Camp Nou Experience', { genre: 'Tour Estadios' }, 'deportes', 'deportes-otros'],
  ['Sin título', { description: 'La escuela concertada presenta su carrera profesional.' }, 'otro', 'otros'],
  ['Una noche especial', { categories: 'https://example.org/tipos/Conciertos' }, 'musica', 'conciertos'],
  ['Taller de cocina', {}, 'gastronomia', 'talleres-cocina'],
  ['Feria gastronómica', {}, 'gastronomia', 'ferias-gastronomicas'],
  ['Taller de fotografía', {}, 'educacion', 'talleres'],
  ['Conferencia sobre música', {}, 'educacion', 'charlas'],
  ['Cafès científics de la Universitat de Barcelona', {}, 'educacion', 'charlas'],
  ['La semana del libro en catalán', {}, 'educacion', 'charlas'],
  ['Un León para Gaudí', { description: 'Les biblioteques presenten el llibre de Maite López.' }, 'educacion', 'charlas'],
  ['Caminar és fer salut', {}, 'deportes', 'senderismo'],
  ['Snorkel en la playa de Montgat', {}, 'deportes', 'deportes-otros'],
  ['Ironman Barcelona', {}, 'deportes', 'running'],
  ['Partido infantil', { categories: 'Esports' }, 'deportes', 'deportes-otros'],
  ['Campeonato de videojuegos', { genre: 'E-sports' }, 'tecnologia', 'gaming'],
  ['Hackathon de inteligencia artificial', {}, 'tecnologia', 'ia-software'],
  ['Exposición digital', { segment: 'Technology' }, 'arte', 'exposiciones'],
  ['Cafè Curt. El millor cinema en petit format', { categories: 'agenda:categories/dansa' }, 'cine', 'peliculas'],
  ['Festa Major de Santa Rosalia', { categories: ['agenda:categories/festes', 'agenda:ambits/musica'] }, 'otro', 'fiestas-populares'],
  ['Festival Terrer Empordà', { categories: 'agenda:ambits/musica' }, 'musica', 'festivales'],
  ['Vespres en Vers', { categories: 'agenda:ambits/llibres-i-lletres' }, 'educacion', 'charlas'],
  ['Un artista desconocido', { segment: 'Music' }, 'musica', 'conciertos'],
  ['Un artista desconocido', { description: 'Durante su carrera visitó un restaurante junto al teatro.' }, 'otro', 'otros'],
  ['Sin datos', { venue: 'Teatro del Jazz', location: 'Museo del vino', price: 'Cata gratis', audience: 'Familia' }, 'otro', 'otros'],
  ['Monólogo sobre fútbol', {}, 'arte', 'comedia-monologos'],
  ['Fiesta mayor', {}, 'otro', 'fiestas-populares'],
  ['Mercadillo de artesanía', {}, 'otro', 'mercadillos'],
];
for (const [title, fields, category, subcategory] of cases) {
  test(title, () => {
    const actual = categoryFromText({ title, ...fields });
    assert.equal(actual.slug, category);
    assert.equal(actual.subcategory_slug, subcategory);
    assert.ok(actual.name && actual.subcategory_name);
  });
}
test('positional interface remains usable, with complete defaults', () => {
  assert.equal(categoryFromText('Concert de jazz').slug, 'musica');
  assert.equal(categoryFromText().slug, 'otro');
});
