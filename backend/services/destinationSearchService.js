// Official API and attribution: https://www.cartociudad.es/web/portal/faq
const ATTRIBUTION = 'CC BY 4.0 www.scne.es/productos.html#CartoCiudad';
const SOURCE_URL = 'https://www.scne.es/productos.html#CartoCiudad';

export function createDestinationSearch({ fetchImpl = fetch, now = Date.now,
  baseUrl = process.env.DESTINATION_GEOCODER_URL || 'https://www.cartociudad.es/geocoder/api/geocoder/' } = {}) {
  const cache = new Map();
  const pending = new Map();
  async function cached(key, load) {
    const saved = cache.get(key);
    if (saved && now() - saved.at < 86400000) return saved.data;
    if (pending.has(key)) return pending.get(key);
    const request = load().then((data) => {
      if (cache.size >= 300) cache.delete(cache.keys().next().value);
      cache.set(key, { at: now(), data });
      return data;
    }).finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  }
  async function get(method, params) {
    const url = new URL(method, baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
    url.search = new URLSearchParams(params).toString();
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(10000), headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('El buscador de destinos no está disponible. Inténtalo de nuevo.');
    return response.json();
  }
  const normalizeType = (type) => String(type || '').toLowerCase();
  function normalizePlace(item, withCoordinates = false) {
    const type = normalizeType(item?.type);
    if (!['municipio', 'poblacion'].includes(type) || !/^\d{1,20}$/.test(String(item.id))) return null;
    const city = item.poblacion || item.muni || item.address;
    if (!city) return null;
    const result = { id: String(item.id), type, city, province: item.province || '',
      label: [...new Set([city, item.province].filter(Boolean))].join(', '),
      attribution: ATTRIBUTION, attributionUrl: SOURCE_URL };
    if (withCoordinates) {
      const latitude = Number(item.lat), longitude = Number(item.lng);
      // CartoCiudad candidates return 0,0 placeholders; only find resolves them.
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < 27 || latitude > 44.5 || longitude < -19 || longitude > 5) return null;
      Object.assign(result, { latitude, longitude });
    }
    return result;
  }
  return {
    async search(query) {
      const q = String(query || '').trim();
      if (q.length < 3 || q.length > 100) throw new RangeError('Escribe entre 3 y 100 caracteres.');
      return cached(`search:${q.toLocaleLowerCase('es')}`, async () => {
        const data = await get('candidates', { q, limit: '12' });
        if (!Array.isArray(data)) throw new Error('Respuesta de destinos no válida.');
        const places = data.map((item) => normalizePlace(item)).filter(Boolean);
        // Prefer populated centres over polygon centroids and collapse duplicates.
        places.sort((a, b) => Number(b.type === 'poblacion') - Number(a.type === 'poblacion'));
        const seen = new Set();
        return places.filter((place) => {
          const key = `${place.city}:${place.province}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).slice(0, 6);
      });
    },
    async resolve(id, type) {
      if (!/^\d{1,20}$/.test(String(id)) || !['municipio', 'poblacion'].includes(type)) throw new RangeError('Destino no válido.');
      return cached(`place:${type}:${id}`, async () => {
        const data = await get('find', { id: String(id), type });
        const place = normalizePlace(data, true);
        if (!place || place.id !== String(id) || place.type !== type) throw new Error('No se ha podido localizar ese destino. Prueba otra población.');
        return place;
      });
    },
  };
}
