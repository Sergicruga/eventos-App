// Classification happens on import, not independently in each app installation.
// Never use a venue, address, price or audience as an event's subject.
const CATEGORY_NAMES = {
  musica: 'Música', deportes: 'Deportes', arte: 'Arte', tecnologia: 'Tecnología',
  educacion: 'Educación', gastronomia: 'Gastronomía', cine: 'Cine', otro: 'Otro',
};
const SUBCATEGORY_NAMES = {
  conciertos: 'Conciertos', festivales: 'Festivales', 'dj-electronica': 'DJ / electrónica',
  flamenco: 'Flamenco', 'jazz-blues': 'Jazz / blues', 'clasica-opera': 'Clásica / ópera',
  futbol: 'Fútbol', running: 'Running / carreras', 'fitness-yoga': 'Fitness / yoga',
  senderismo: 'Senderismo', motor: 'Motor', baloncesto: 'Baloncesto', 'deportes-otros': 'Otros deportes',
  teatro: 'Teatro', exposiciones: 'Exposiciones', danza: 'Danza', circo: 'Circo',
  'comedia-monologos': 'Comedia / monólogos', 'museos-visitas': 'Museos / visitas', 'arte-otros': 'Otros arte',
  gaming: 'Gaming', startups: 'Startups', 'ia-software': 'IA / software', robotica: 'Robótica',
  'tecnologia-otros': 'Otros tecnología', talleres: 'Talleres', charlas: 'Charlas', cursos: 'Cursos',
  'educacion-otros': 'Otros educación', 'ferias-gastronomicas': 'Ferias gastronómicas', catas: 'Catas',
  mercados: 'Mercados', 'talleres-cocina': 'Talleres de cocina', 'gastronomia-otros': 'Otros gastronomía',
  peliculas: 'Películas', documentales: 'Documentales', 'ciclos-proyecciones': 'Ciclos / proyecciones',
  'cine-otros': 'Otros cine', 'fiestas-populares': 'Fiestas populares', ferias: 'Ferias',
  mercadillos: 'Mercadillos', familia: 'Familia', otros: 'Otros',
};
const normalize = (value = '') => String(value).replace(/<[^>]*>/g, ' ')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/&(?:amp|nbsp);/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

const result = (slug, subcategory, method) => ({
  slug, name: CATEGORY_NAMES[slug], subcategory_slug: subcategory,
  subcategory_name: SUBCATEGORY_NAMES[subcategory], classification_method: method,
});

// Exact provider labels: a person's name such as "El Mago Pop" is not a genre.
// Specific genres are inspected before broad segments such as Arts & Theatre.
const LABELS = new Map();
function labels(category, subcategory, aliases) {
  for (const alias of aliases.split('|')) LABELS.set(normalize(alias), [category, subcategory]);
}
labels('musica', 'conciertos', 'Pop & Rock|Rock|Pop|Metal|Heavy Metal|Alternative|Alternativa|Indie|Hip-hop & Funk|Hip Hop|Rap|R&B|Reggaeton|Latino|World|World Music|Country|Otros conciertos|Other concerts|Concert|Concierto|Conciertos|Concerts|Concerts de música');
labels('musica', 'festivales', 'Festivales de música|Festival de música|Music festivals');
labels('musica', 'dj-electronica', 'Electrónica|Electronic|Dance/Electronic|Dance & Electronic|Techno|House|DJ');
labels('musica', 'flamenco', 'Música flamenca|Flamenco');
labels('musica', 'jazz-blues', 'Jazz & Blues|Jazz|Blues|Soul|Swing');
labels('musica', 'clasica-opera', 'Música clásica|Classical|Classical Music|Ópera|Opera|Zarzuela');
labels('arte', 'teatro', 'Musicales|Musical|Musical infantil|Musicals|Musical theatre|Musical theater|Drama|Obras de teatro|Otras obras|Teatro infantil|Children\'s Theatre');
labels('arte', 'comedia-monologos', 'Comedy|Comedia|Monólogo|Monólogos|Monòlegs|Humor|Stand Up|Stand-up comedy');
labels('arte', 'danza', 'Ballet|Danza|Dansa|Dance|Baile flamenco');
labels('arte', 'circo', 'Circo|Circ|Circus');
labels('arte', 'exposiciones', 'Exposiciones|Exposició|Exposicions|Exposición|Exhibition|Exhibitions');
labels('arte', 'museos-visitas', 'Museos|Museus|Museums|Visitas guiadas|Visites guiades|Guided tours|Rutes i visites');
labels('arte', 'arte-otros', 'Magia|Magic|Cabaret|Otros shows|Other shows');
labels('deportes', 'futbol', 'Fútbol|Football|Soccer');
labels('deportes', 'baloncesto', 'Baloncesto|Basketball|Basket|Bàsquet');
labels('deportes', 'running', 'Running|Carreras|Maratón|Trail|Triatlón|Triathlon');
labels('deportes', 'fitness-yoga', 'Yoga|Fitness|Pilates');
labels('deportes', 'senderismo', 'Senderismo|Senderisme|Hiking|Trekking');
labels('deportes', 'motor', 'Motor|Motorsports|Motociclismo|Automovilismo');
labels('deportes', 'deportes-otros', 'Wrestling|Lucha libre|Boxing|Boxeo|Tennis|Tenis & Padel|Natación|Swimming|Cycling|Ciclismo|Otros deportes|Tour Estadios');
labels('cine', 'documentales', 'Documental|Documentales|Documentary');
labels('cine', 'peliculas', 'Películas|Pel·lícules|Film|Films|Movies');
labels('cine', 'ciclos-proyecciones', 'Proyecciones|Projeccions|Ciclos de cine|Film screenings');
labels('gastronomia', 'catas', 'Catas|Tast|Tastos|Degustaciones');
labels('gastronomia', 'ferias-gastronomicas', 'Ferias gastronómicas|Fires gastronòmiques');
labels('gastronomia', 'talleres-cocina', 'Talleres de cocina|Tallers de cuina');
labels('tecnologia', 'gaming', 'Gaming|Videojuegos|Videojocs|E-sports');
labels('tecnologia', 'robotica', 'Robótica|Robotics');
labels('tecnologia', 'ia-software', 'Software|Inteligencia artificial|Artificial intelligence|Programación');
labels('tecnologia', 'startups', 'Startups|Hackathon|Networking empresarial');
labels('educacion', 'talleres', 'Talleres|Tallers|Workshops');
labels('educacion', 'charlas', 'Charlas|Xerrades|Conferencias|Conferències|Col·loquis|Llibres i lletres');
labels('educacion', 'cursos', 'Cursos|Cursos de formación|Courses');
labels('otro', 'fiestas-populares', 'Fiestas populares|Festes populars');

const BROAD_LABELS = new Map([
  ['musica', ['musica', 'conciertos']], ['music', ['musica', 'conciertos']],
  ['conciertos y festivales', ['musica', 'conciertos']],
  ['musika', ['musica', 'conciertos']], ['deportes', ['deportes', 'deportes-otros']],
  ['sports', ['deportes', 'deportes-otros']], ['esports', ['deportes', 'deportes-otros']],
  ['arte', ['arte', 'arte-otros']], ['arts theatre', ['arte', 'arte-otros']],
  ['teatro', ['arte', 'teatro']], ['teatre', ['arte', 'teatro']],
  ['theatre', ['arte', 'teatro']], ['theater', ['arte', 'teatro']],
  ['artes escenicas', ['arte', 'arte-otros']], ['tecnologia', ['tecnologia', 'tecnologia-otros']],
  ['arts visuals', ['arte', 'arte-otros']], ['divulgacio', ['educacion', 'educacion-otros']],
  ['technology', ['tecnologia', 'tecnologia-otros']], ['educacion', ['educacion', 'educacion-otros']],
  ['education', ['educacion', 'educacion-otros']], ['gastronomia', ['gastronomia', 'gastronomia-otros']],
  ['cine', ['cine', 'peliculas']], ['cinema', ['cine', 'peliculas']],
  ['cine y actividades audiovisuales', ['cine', 'peliculas']],
  ['film', ['cine', 'peliculas']], ['familia', ['otro', 'familia']],
  ['family', ['otro', 'familia']], ['infantil y familiar', ['otro', 'familia']],
  ['infantil', ['otro', 'familia']],
]);

// Keep metadata fields separate; do not stringify objects to "[object Object]".
function metadataValues(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.flatMap(metadataValues);
  if (typeof value === 'object') return metadataValues(value.name || value.label || value.title || value.value);
  return String(value).split(/[,;|]/).map((part) => {
    // Gencat/Madrid send taxonomy paths, not display labels.
    const leaf = /[:/].*\//.test(part) ? part.split('/').filter(Boolean).pop() : part;
    try { return decodeURIComponent(leaf).replace(/([a-z])([A-Z])/g, '$1 $2'); }
    catch { return leaf; }
  });
}

// Concrete event types before subject words. This avoids treating an exhibition
// about food as a tasting, or a documentary about rock as a live concert.
const TITLE_RULES = [
  [/\b(exposicio\w*|exhibition\w*)\b/, 'arte', 'exposiciones'],
  [/\b(documental\w*|documentary)\b/, 'cine', 'documentales'],
  [/\b(monolog\w*|monoleg\w*|comedia|comedy|stand up|humor)\b/, 'arte', 'comedia-monologos'],
  [/\b(ballet|danza|dansa)\b/, 'arte', 'danza'],
  [/\b(circo|circ|circus|clown|titelles|titeres)\b/, 'arte', 'circo'],
  [/\b(show musical|teatro musical|teatre musical|musicales|el musical)\b/, 'arte', 'teatro'],
  [/\b(visita\w* guiada\w*|portes obertes|puertas abiertas|museu\w*|museo\w*)\b/, 'arte', 'museos-visitas'],
  [/\b(magia|mago|magician|cabaret)\b/, 'arte', 'arte-otros'],
  [/\b(feria|fira|festival)\b.*\bgastronom\w*\b/, 'gastronomia', 'ferias-gastronomicas'],
  [/\b(taller\w*|workshop)\b.*\b(cocina|cuina|gastronom\w*)\b/, 'gastronomia', 'talleres-cocina'],
  [/\b(catas?|tast|tastos|degustacio\w*|maridaje|maridatge)\b/, 'gastronomia', 'catas'],
  [/\b(taller\w*|workshop\w*)\b/, 'educacion', 'talleres'],
  [/^jornada\b/, 'educacion', 'charlas'],
  [/\b(charla\w*|xerrad\w*|conferencia\w*|conferencie\w*|coloquio\w*|col loqui\w*|cafes cientifics|presentacion del libro|presentacio del llibre)\b/, 'educacion', 'charlas'],
  [/\b(curso\w*|curs|cursos|formacio\w*|seminari\w*|masterclass)\b/, 'educacion', 'cursos'],
  [/\b(cine|cinema|pelicula\w*|pel licul\w*|filmets|film\w*|proyeccio\w*|projeccio\w*|cortometraje\w*|curtmetratge\w*)\b/, 'cine', 'peliculas'],
  [/\b(teatro|teatre|theatre|theater)\b/, 'arte', 'teatro'],
  [/\b(festival\w*|primavera sound|cruilla|sonar)\b.*\b(musica|jazz|rock|pop)\b/, 'musica', 'festivales'],
  [/\b(dj|electronica|techno|house)\b/, 'musica', 'dj-electronica'],
  [/\b(jazz|blues|swing|soul)\b/, 'musica', 'jazz-blues'],
  [/\b(clasica|opera|orquesta|orquestra|sinfonic\w*|zarzuela)\b/, 'musica', 'clasica-opera'],
  [/\b(flamenco|sevillanas|rumba)\b/, 'musica', 'flamenco'],
  [/\b(musica|conciertos?|concerts?|recital\w*|gira|rock|pop|metal|indie|rap|hip hop|reggaeton|tributo\w*|tribut\w*|acustic\w*)\b/, 'musica', 'conciertos'],
  [/\b(futbol|football|soccer)\b/, 'deportes', 'futbol'],
  [/\b(basket\w*|basquet|baloncesto)\b/, 'deportes', 'baloncesto'],
  [/\b(running|carrera\w*|cursa|curses|maraton\w*|marato|trail|ironman|ultra|triathlon|triatlo\w*)\b/, 'deportes', 'running'],
  [/\b(yoga|fitness|pilates|zumba)\b/, 'deportes', 'fitness-yoga'],
  [/\b(senderism\w*|trekking|caminada|caminar|hiking)\b/, 'deportes', 'senderismo'],
  [/\b(motocicl\w*|automovilis\w*|karting|rally|formula 1|motogp)\b/, 'deportes', 'motor'],
  [/\b(wrestling|lucha libre|boxeo|tenis|tennis|padel|snorkel|natacio\w*|ciclism\w*)\b/, 'deportes', 'deportes-otros'],
  [/\b(gaming|videojuego\w*|videojoc\w*|e sports)\b/, 'tecnologia', 'gaming'],
  [/\b(robotica|robotics|robots?)\b/, 'tecnologia', 'robotica'],
  [/\b(software|inteligencia artificial|programacion|programacio|hackathon)\b/, 'tecnologia', 'ia-software'],
  [/\b(startup\w*|networking empresarial)\b/, 'tecnologia', 'startups'],
  [/\b(gastronom\w*|showcooking|cuina|cocina)\b/, 'gastronomia', 'gastronomia-otros'],
  [/\b(semana del libro|setmana del llibre|club de lectura|poesia|literatura|presenten el llibre)\b/, 'educacion', 'charlas'],
  [/\b(fiesta\w* popular\w*|festes populars|festa major|fiesta mayor|verbena|romeria)\b/, 'otro', 'fiestas-populares'],
  [/\b(mercadillo\w*|rastro)\b/, 'otro', 'mercadillos'],
  [/\b(feria\w*|fira|fires)\b/, 'otro', 'ferias'],
];

function fromTitle(text) {
  const rule = TITLE_RULES.find(([pattern]) => pattern.test(text));
  return rule ? rule.slice(1) : null;
}

export function categoryFromText(input = '', ...legacyParts) {
  // Positional calls remain supported, but all importers use named fields.
  const event = input && typeof input === 'object'
    ? input : { title: input, description: legacyParts.filter(Boolean).join(' ') };
  const title = normalize(event.title);
  const titleMatch = fromTitle(title);
  const genres = [event.subgenre, event.genre].flatMap(metadataValues);
  const categories = metadataValues(event.categories);
  const titleIsFormat = /\b(exposicio\w*|documental\w*|ballet|monolog\w*|monoleg\w*|comedia|cine|cinema|filmets|show musical|teatro musical|festa major|fiesta mayor)\b/.test(title)
    || /^(taller\w*|curso\w*|curs)\b/.test(title) || /^jornada\s*:/i.test(event.title || '');
  for (const value of [...genres, ...categories]) {
    // Subject tags in public agendas can contradict an explicit event format.
    // Official genres still win (e.g. Magia beats the artist name El Mago Pop).
    if (!genres.includes(value) && titleIsFormat && titleMatch) return result(...titleMatch, 'title');
    const mapped = LABELS.get(normalize(value));
    if (mapped) {
      // A festival is a format; the feed can still describe its genre as Classical.
      if (mapped[0] === 'musica' && /\bfestival\w*\b/.test(title)) {
        return result('musica', 'festivales', 'provider+title');
      }
      return result(...mapped, 'provider');
    }
  }
  const broad = [...genres, ...categories, ...metadataValues(event.segment)]
    .map((value) => BROAD_LABELS.get(normalize(value))).find(Boolean);
  // Refine within an official broad category; do not let a person's name override it.
  if (broad?.[0] === 'musica' && /\bfestival\w*\b/.test(title)) return result('musica', 'festivales', 'provider+title');
  if (broad) return result(...(titleMatch && (titleMatch[0] === broad[0] || titleIsFormat) ? titleMatch : broad), titleIsFormat ? 'title' : 'provider');
  if (titleMatch) return result(...titleMatch, 'title');

  // Description is the last resort. Multiple different subjects are ambiguous,
  // not a reason to give Sports automatic priority. Ignore generic "carrera",
  // "tour", "pop", "motor", "digital" and venue words at this stage.
  const description = normalize(event.description).slice(0, 1600);
  const strongDescriptionRules = [
    [/\b(exposicio\w*|exhibition\w*)\b/, 'arte', 'exposiciones'],
    [/\b(documental\w*|documentary)\b/, 'cine', 'documentales'],
    [/\b(monolog\w*|monoleg\w*|stand up|comedia)\b/, 'arte', 'comedia-monologos'],
    [/\b(ballet|espectaculo de danza|espectacle de dansa)\b/, 'arte', 'danza'],
    [/\b(show musical|teatro musical|teatre musical)\b/, 'arte', 'teatro'],
    [/\b(visita guiada|visites guiades)\b/, 'arte', 'museos-visitas'],
    [/\b(conciertos?|concerts?|recital\w*)\b/, 'musica', 'conciertos'],
    [/\b(taller\w*|workshop\w*)\b/, 'educacion', 'talleres'],
    [/\b(xerrad\w*|conferencia\w*|conferencie\w*|coloquio\w*|col loqui\w*|presenten el llibre)\b/, 'educacion', 'charlas'],
    [/\b(curso de|curs de|seminario de|seminari de)\b/, 'educacion', 'cursos'],
    [/\b(carrera popular|cursa popular|maraton|running|triatlon)\b/, 'deportes', 'running'],
    [/\b(senderismo|senderisme|trekking|caminada)\b/, 'deportes', 'senderismo'],
    [/\b(taller de cocina|taller de cuina|feria gastronomica|cata de vinos|tast de vins)\b/, 'gastronomia', 'gastronomia-otros'],
    [/\b(inteligencia artificial|programacion de software|robotica)\b/, 'tecnologia', 'tecnologia-otros'],
  ];
  const matches = strongDescriptionRules.filter(([pattern]) => pattern.test(description));
  const descriptionCategories = new Set(matches.map(([, category]) => category));
  if (descriptionCategories.size === 1 && matches.length) return result(...matches[0].slice(1), 'description');
  return result('otro', 'otros', 'unclassified');
}
