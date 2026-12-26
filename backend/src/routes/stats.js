import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { readStore } from '../services/store.js';
import { pool } from '../services/postgres.js';
import { recent } from '../services/audit.js';
import { visitorStats } from '../services/visitors.js';
import { financialAnalytics } from './finance.routes.js';

const router = Router();
const range = z.strictObject({
  from: z.iso.date().default(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0,10)),
  to: z.iso.date().default(() => new Date().toISOString().slice(0,10))
}).refine(q => q.from <= q.to && Date.parse(q.to) - Date.parse(q.from) <= 366 * 86400000);

router.get('/', validate(range, 'query'), async (req, res) => {
  const data = await readStore();
  const finance = financialAnalytics(data, req.input);
  const visitors = await visitorStats(req.input);
  const pendingInquiries = pool
    ? Number((await pool.query("SELECT count(*) FROM public.inquiries WHERE status = $1", ['new'])).rows[0].count)
    : null;
  const activity = (await recent()).filter(e => {
    const day = new Date(e.at).toISOString().slice(0,10);
    return day >= req.input.from && day <= req.input.to;
  });
  res.json({
    range: req.input,
    properties: {
      total: finance.inventory.total,
      available: finance.inventory.byStatus.available || 0,
      sold: finance.inventory.byStatus.sold || 0,
      rented: finance.inventory.byStatus.rented || 0,
      sale: finance.inventory.byPurpose.sale || 0,
      rent: finance.inventory.byPurpose.rent || 0
    },
    pendingInquiries, finance, visitors, recentActivity: activity
  });
});
export default router;
