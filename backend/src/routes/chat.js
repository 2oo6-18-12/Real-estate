import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { readStore } from '../services/store.js';
import { rank } from '../services/search.js';
const router = Router();
const filters = z.strictObject({
  city: z.string().max(120).optional(),
  budget: z.number().nonnegative().optional(),
  rooms: z.int().nonnegative().optional(),
  type: z
    .enum(['apartment', 'villa', 'commercial', 'land', 'house'])
    .optional(),
  purpose: z.enum(['rent', 'sale']).optional(),
});
router.post(
  '/',
  rateLimit({ limit: 15, windowMs: 60000 }),
  validate(
    z.strictObject({
      message: z.string().trim().min(1).max(600),
      filters: filters.optional(),
    })
  ),
  async (req, res) => {
    let parsed = {},
      mode = 'local';
    if (process.env.GEMINI_API_KEY)
      try {
        const response = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/' +
            encodeURIComponent(process.env.GEMINI_MODEL || 'gemini-2.5-flash') +
            ':generateContent',
          {
            method: 'POST',
            signal: AbortSignal.timeout(5000),
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': process.env.GEMINI_API_KEY,
            },
            body: JSON.stringify({
              systemInstruction: {
                parts: [
                  {
                    text: 'Extract real estate search filters as JSON. Optional keys: city (literal user spelling), budget (max DZD), rooms (minimum integer), type (apartment,villa,commercial,land,house), purpose (rent,sale). Omit unknown fields.',
                  },
                ],
              },
              contents: [{ parts: [{ text: req.input.message }] }],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          }
        );
        if (response.ok) {
          parsed = filters.parse(
            JSON.parse(
              (await response.json()).candidates[0].content.parts[0].text
            )
          );
          mode = 'gemini';
        }
      } catch {
        /* Local search remains available. */
      }
    const f = { ...parsed, ...req.input.filters };
    const rows = (await readStore()).properties.filter(
      (p) =>
        p.status === 'available' &&
        (!f.city || p.city.toLowerCase().includes(f.city.toLowerCase())) &&
        (!f.type || p.type === f.type) &&
        (!f.purpose || p.purpose === f.purpose) &&
        (f.budget == null || p.price <= f.budget) &&
        (f.rooms == null || p.rooms >= f.rooms)
    );
    const ranked = rank(rows, req.input.message);
    const hits = (ranked.length ? ranked : Object.keys(f).length ? rows : [])
      .slice(0, 5)
      .map(({ id,publicId,title, price, city, type, purpose, rooms, rentPeriod }) => ({
        id:publicId??id,
        title,
        price,
        city,
        type,
        purpose,
        rooms,
        rentPeriod,
      }));
    res.json({ mode, hits });
  }
);
export default router;
