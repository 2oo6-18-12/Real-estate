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
        bedrooms: p.rooms,
        area_sqm: p.area,
        images: p.images.map(id => '/api/property-images/' + p.id + '/' + id),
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
    const { type, category, minPrice, maxPrice, beds, location } = req.query;
    if ([minPrice, maxPrice, beds].some(v => v !== undefined &&
        (typeof v !== 'string' || !Number.isFinite(Number(v)) || Number(v) < 0)) ||
        [type, category, location].some(v => v !== undefined && typeof v !== 'string'))
      return res.status(400).json({ error: 'Invalid filters' });
    const filtered = rows.filter(p =>
      (!type || p.listing_type === type) &&
      (!category || p.property_category === category) &&
      (minPrice === undefined || p.price >= Number(minPrice)) &&
      (maxPrice === undefined || p.price <= Number(maxPrice)) &&
      (beds === undefined || p.bedrooms >= Number(beds)) &&
      (!location || (p.location + ' ' + p.title).toLowerCase().includes(location.toLowerCase())));
    res.json({ success: true, count: filtered.length, data: filtered });
  });
export default router;
