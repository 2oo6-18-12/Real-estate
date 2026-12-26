import { rank } from '../services/search.js';
import { Router } from 'express';
import { z } from 'zod';
import { validate, label } from '../middleware/validate.js';
import { readStore } from '../services/store.js';

const router = Router();

router.post(
  '/search',
  validate(z.strictObject({ query: label })),
  async (req, res) => {
    const hits = rank((await readStore()).properties, req.input.query)
      .slice(0, 10)
      .map(({ id, title, price, city, matched, score }) => ({
        id,
        title,
        price,
        city,
        matched,
        score,
      }));
    res.json({ hits });
  }
);
router.get('/estimate/:id', async (req, res) => {
  const { properties } = await readStore();
  const target = properties.find((p) => p.id === req.params.id);
  if (!target) return res.sendStatus(404);
  const neighbors = properties
    .filter(
      (p) =>
        p.id !== target.id &&
        p.status === 'available' &&
        p.type === target.type &&
        p.purpose === target.purpose &&
        (p.purpose !== 'rent' || p.rentPeriod === target.rentPeriod) &&
        p.city.toLowerCase() === target.city.toLowerCase() &&
        Math.abs(p.area - target.area) <= target.area * 0.5
    )
    .map((p) => {
      const rooms =
        p.rooms == null || target.rooms == null
          ? 0
          : Math.abs(p.rooms - target.rooms);
      return {
        id: p.id,
        distance: Math.abs(p.area / target.area - 1) + rooms * 0.1,
        unitPrice: p.price / p.area,
      };
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5);
  if (neighbors.length < 3) {
    return res
      .status(422)
      .json({
        error: 'At least three comparable listings required',
        count: neighbors.length,
      });
  }
  let sum = 0;
  let weights = 0;
  for (const neighbor of neighbors) {
    const weight = 1 / (0.1 + neighbor.distance);
    sum += neighbor.unitPrice * weight;
    weights += weight;
  }
  res.json({
    estimatedAskingPrice: Math.round((sum / weights) * target.area * 100) / 100,
    currency: 'DZD',
    comparableIds: neighbors.map((n) => n.id),
  });
});

export default router;
