import { Router } from 'express';
import { readStore } from '../services/store.js';
import { pool } from '../services/postgres.js';
import postgresRoutes from './public-properties.js';
const router = Router();
if (pool) router.use(postgresRoutes);
else
  router.get('/{:id}', async (req, res) => {
    const rows = (await readStore()).properties
      .filter((p) => p.status === 'available')
      .map((p) => ({
        id: p.id,
        title: p.title,
        location: p.city,
        listing_type: p.purpose,
        property_category: p.type,
        price: p.price,
        description: p.description,
        rent_period: p.rentPeriod ?? (p.purpose === 'rent' ? 'monthly' : null),
        latitude: p.latitude ?? null,
        longitude: p.longitude ?? null,
        coordinates_verified: p.coordinatesVerified === true,
      }));
    if (req.params.id) {
      const item = rows.find((p) => p.id === req.params.id);
      return item
        ? res.json({ success: true, data: item })
        : res.sendStatus(404);
    }
    res.json({ success: true, count: rows.length, data: rows });
  });
export default router;
