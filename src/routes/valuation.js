const { Router } = require('express');
const { z } = require('zod');
const model = require('../../ml/model.json');
const integer = (max) => z.number().int().min(0).max(max);
const schema = z.strictObject({
  purpose: z.enum(['sale', 'rent']),
  city: z.enum(model.choices.city),
  category: z.enum(model.choices.category),
  condition: z.enum(model.choices.condition),
  area: z.number().min(27).max(600),
  bedrooms: integer(24),
  bathrooms: integer(12),
  age: integer(75),
  floor: integer(10),
  parking: integer(1),
  amenities: integer(4),
});
const router = Router();
router.post('/', (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ success: false, message: 'Check the valuation fields' });
  const p = parsed.data;
  const { weights, logRadius } = model.models[p.purpose];
  const features = [1, Math.log(p.area), ...model.numeric.slice(1).map((k) => p[k])];
  for (const [key, values] of Object.entries(model.choices)) {
    features.push(...values.slice(1).map((v) => Number(p[key] === v)));
  }
  const logPrice = weights.reduce((total, w, i) => total + w * features[i], 0);
  res.json({
    dataSource: 'synthetic',
    marketValidated: false,
    estimate: Math.round(Math.exp(logPrice)),
    currency: 'DZD',
    period: p.purpose === 'rent' ? 'month' : 'sale',
    lower: Math.round(Math.exp(logPrice - logRadius)),
    upper: Math.round(Math.exp(logPrice + logRadius)),
  });
});
module.exports = router;
