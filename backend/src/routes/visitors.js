import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { readStore } from '../services/store.js';
import { recordVisit } from '../services/visitors.js';

const router = Router();
const event = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('visit'), sessionId: z.uuid() }),
  z.strictObject({ kind: z.literal('property_view'), sessionId: z.uuid(), propertyId: z.union([z.uuid(), z.coerce.number().int().positive().safe()]) })
]);
router.post('/', rateLimit({ windowMs: 60000, limit: 60 }), validate(event), async (req, res) => {
  let propertyId = '';
  if (req.input.kind === 'property_view') {
    const property = (await readStore()).properties.find(p =>
      (p.id === req.input.propertyId || p.publicId === req.input.propertyId) && p.status === 'available');
    if (!property) return res.status(404).json({ error: 'Property not found' });
    propertyId = property.id;
  }
  const accepted = await recordVisit({
    day: new Date().toISOString().slice(0,10), sessionId: req.input.sessionId,
    kind: req.input.kind, propertyId
  });
  res.status(accepted ? 201 : 200).json({ accepted });
});
export default router;
