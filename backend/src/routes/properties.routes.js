import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { label, amount, validate } from '../middleware/validate.js';
import { readStore, saveStore } from '../services/store.js';
import {
  receiveImage,
  addImage,
  imagePath,
  removeImage,
} from '../services/images.js';

const router = Router();
const property = z.strictObject({
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  coordinatesVerified: z.boolean().optional(),
  title: label,
  city: label,
  type: z.enum(['apartment', 'house', 'villa', 'land', 'commercial']),
  purpose: z.enum(['sale', 'rent']),
  price: amount,
  area: z.number().positive().max(1e8),
  rentPeriod: z.enum(['daily','monthly','yearly']).nullable().optional(),
  bathrooms: z.int().min(0).max(100).optional(),
  rooms: z.int().min(0).max(1000).optional(),
  address: z.string().trim().max(300).optional(),
  description: z.string().trim().max(5000).optional(),
  status: z
    .enum(['available', 'reserved', 'sold', 'rented'])
    .default('available'),
});
const compatible = (p) =>
  (!p.coordinatesVerified || (p.latitude != null && p.longitude != null)) &&
  !(
    (p.status === 'sold' && p.purpose === 'rent') ||
    (p.status === 'rented' && p.purpose === 'sale')
  );
const filters = z
  .strictObject({
    ...property.pick({ city: true, type: true, purpose: true, status: true })
      .shape,
    q: label,
  })
  .partial()
  .extend({
    status: property.shape.status.removeDefault().optional(),
    page: z.coerce.number().int().positive().max(1e6).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  });

router.get('/', validate(filters, 'query'), async (req, res) => {
  const { q, page, limit, ...fields } = req.input;
  const matches = (await readStore()).properties.filter(
    (p) =>
      Object.entries(fields).every(([key, value]) => p[key] === value) &&
      (!q ||
        [p.title, p.city, p.address]
          .join(' ')
          .toLowerCase()
          .includes(q.toLowerCase()))
  );
  res.json({
    total: matches.length,
    page,
    items: matches.slice((page - 1) * limit, page * limit),
  });
});

router.post('/', validate(property.refine(compatible)), async (req, res) => {
  const data = await readStore();
  const now = new Date().toISOString();
  const item = {
    id: randomUUID(),
    ...req.input,
    images: [],
    createdAt: now,
    updatedAt: now,
  };
  data.properties.unshift(item);
  await saveStore(data);
  res.status(201).json(item);
});

router.param('id', async (req, res, next, id) => {
  req.store = await readStore();
  req.property = req.store.properties.find((p) => p.id === id);
  if (!req.property)
    return res.status(404).json({ error: 'Property not found' });
  next();
});

router.get('/:id', async (req, res) => res.json(req.property));

const patch = property
  .partial()
  .extend({ status: property.shape.status.removeDefault().optional() });
router.patch(
  '/:id',
  validate(patch.refine((obj) => Object.keys(obj).length > 0)),
  async (req, res) => {
    if (!compatible({ ...req.property, ...req.input })) {
      return res.status(400).json({ error: 'Status conflicts with purpose' });
    }
    Object.assign(req.property, req.input, {
      updatedAt: new Date().toISOString(),
    });
    await saveStore(req.store);
    res.json(req.property);
  }
);

router.delete('/:id', async (req, res) => {
  req.store.properties = req.store.properties.filter((p) => p !== req.property);
  await saveStore(req.store);
  req.property.images.forEach(removeImage);
  res.sendStatus(204);
});

router.put('/:id/images', validate(z.strictObject({images:z.array(z.string()).max(12)})),async(req,res)=>{
  const order=req.input.images;
  if(JSON.stringify([...order].sort())!==JSON.stringify([...req.property.images].sort())) return res.sendStatus(400);
  req.property.images=order;
  await saveStore(req.store);
  res.json(order);
});
router.post('/:id/images', receiveImage, addImage);
router.param('imageId', async (req, res, next, id) => {
  if (!req.property.images.includes(id)) return res.sendStatus(404);
  next();
});
router.get('/:id/images/:imageId', async (req, res) => {
  res.sendFile(imagePath(req.params.imageId), { cacheControl: false });
});
router.delete('/:id/images/:imageId', async (req, res) => {
  req.property.images = req.property.images.filter(
    (id) => id !== req.params.imageId
  );
  req.property.updatedAt = new Date().toISOString();
  await saveStore(req.store);
  removeImage(req.params.imageId);
  res.sendStatus(204);
});

export default router;
