import { Router } from 'express';
import { createDestinationSearch } from '../services/destinationSearchService.js';

export function createDestinationRouter(service = createDestinationSearch()) {
  const router = Router();
  // Bound public search traffic; no login or device location is required.
  const clients = new Map();
  router.use((req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    let bucket = clients.get(key);
    if (!bucket || now - bucket.at >= 60000) bucket = { at: now, count: 0 };
    if (clients.size > 1000) clients.delete(clients.keys().next().value);
    clients.set(key, bucket);
    if (++bucket.count > 30) return res.status(429).json({ error: 'Espera un minuto antes de buscar de nuevo.' });
    next();
  });
  const handle = (action) => async (req, res) => {
    try { res.json(await action(req)); }
    catch (error) { res.status(error instanceof RangeError ? 400 : 503).json({ error: error instanceof RangeError ? error.message : 'El buscador de destinos no está disponible. Inténtalo de nuevo.' }); }
  };
  router.get('/search', handle((req) => service.search(req.query.q)));
  router.get('/resolve', handle((req) => service.resolve(req.query.id, req.query.type)));
  return router;
}
