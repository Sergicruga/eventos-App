const { countDistinctDiscoveryEvents } = require('./eventSearch.cjs');

// Audience is independent of the event's main category.
const FAMILY_SECTION_NAME = 'En familia';
const MIN_FAMILY_PLANS = 3;

const normalize = (value) => String(value ?? '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;|&#160;/gi, ' ')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();

const familyLabel = /^(?:familia|familiar(?:s|es)?|family|family (?:events|shows)|infantil(?:s|es)?|infantil (?:i|y) familiar|infants|kids|nens i nenes|publico infantil|public infantil|(?:teatro|teatre|musical|cine|cinema|espectaculo|espectacle) infantil|children'?s (?:theatre|theater))$/;
const planFormat = /\b(?:(?:taller(?:s|es)?|teatr[eo]|musical(?:s|es)?|cine(?:ma)?|espectaculos?|espectacles?|visit[ae]s?|actividad(?:es)?|activitats?) (?:infantil(?:s|es)?|familiar(?:s|es)?|en familia)|para toda la familia|per a tota la familia)\b/;
const titleFormat = /\b(?:cuentacuentos|contacontes|contes per a infants|titelles|titeres|para ninos(?: y ninas)?|per a infants)\b/;
const adultOnly = /\b(?:solo para adultos|nomes per a adults|exclusivament(?:e)? para adultos|mayores de 18 anos|majors de 18 anys|no (?:es )?apto para menores)\b/;

function hasFamilyAudience(labels = []) {
  return labels.flat().some((label) => String(label ?? '').split(/[,;|]/).some((part) => {
    const leaf = part.trim().split('/').filter(Boolean).pop() || '';
    return familyLabel.test(normalize(leaf));
  }));
}

function isFamilyPlan(event) {
  if (!event) return false;
  const title = normalize(event.title);
  const description = normalize(event.description);
  if (adultOnly.test(title) || adultOnly.test(description)) return false;
  return event.family_friendly === true
    || hasFamilyAudience([event.subcategory_slug, event.subcategory_name, event.genre])
    || titleFormat.test(title) || planFormat.test(title) || planFormat.test(description);
}

function countFamilyPlans(events) {
  return countDistinctDiscoveryEvents(events.filter(isFamilyPlan));
}

module.exports = { FAMILY_SECTION_NAME, MIN_FAMILY_PLANS, hasFamilyAudience, isFamilyPlan, countFamilyPlans };
