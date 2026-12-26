import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { amount, label, validate } from '../middleware/validate.js';
import { readStore, saveStore } from '../services/store.js';

const router = Router();
const entry = z.strictObject({
  eventId: z.uuid().optional(),
  kind: z.enum(['commission', 'expense']),
  amount,
  date: z.iso.date(),
  propertyId: z.uuid().optional(),
  note: label.optional(),
});
const range = z
  .strictObject({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    propertyId: z.uuid().optional(),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to);

function select(entries, { from, to, propertyId }) {
  return entries.filter(
    (e) =>
      (!from || e.date >= from) &&
      (!to || e.date <= to) &&
      (!propertyId || e.propertyId === propertyId)
  );
}

router.get('/entries', validate(range, 'query'), async (req, res) => {
  res.json(select((await readStore()).entries, req.input));
});

router.post('/entries', validate(entry), async (req, res) => {
  const data = await readStore();
  if (req.input.kind === 'commission') {
    req.input.eventId ??=
      req.input.propertyId + '|' + req.input.date + '|' + req.input.amount;
    if (
      data.entries.some(
        (e) =>
          !e.voidedAt &&
          e.kind === 'commission' &&
          (e.eventId ?? e.propertyId + '|' + e.date + '|' + e.amount) ===
            req.input.eventId
      )
    )
      return res.sendStatus(409);
  }
  const property = data.properties.find((p) => p.id === req.input.propertyId);
  if (req.input.propertyId && !property) return res.sendStatus(404);
  const item = {
    ...req.input,
    id: randomUUID(),
    propertyTitle: property?.title,
    createdBy: req.admin.email,
    createdAt: new Date().toISOString(),
  };
  data.entries.unshift(item);
  await saveStore(data);
  res.status(201).json(item);
});

router.post('/entries/:id/void', async (req, res) => {
  const data = await readStore();
  const item = data.entries.find((e) => e.id === req.params.id);
  if (!item) return res.sendStatus(404);
  if (item.voidedAt) return res.sendStatus(409);
  item.voidedAt = new Date().toISOString();
  item.voidedBy = req.admin.email;
  await saveStore(data);
  res.json(item);
});

function totals(entries) {
  let revenue = 0;
  let expenses = 0;
  for (const e of entries) {
    const cents = Math.round(e.amount * 100);
    if (e.kind === 'commission') revenue += cents;
    else expenses += cents;
  }
  return {
    revenue: revenue / 100,
    expenses: expenses / 100,
    profit: (revenue - expenses) / 100,
  };
}

export function financialAnalytics({ properties, entries }, filters = {}) {
  const active = select(entries, filters).filter((e) => !e.voidedAt);
  const months = Object.groupBy(active, (e) => e.date.slice(0, 7));
  const inventory = properties.filter(
    (p) => !filters.propertyId || p.id === filters.propertyId
  );
  const counts = (field) =>
    Object.fromEntries(
      Object.entries(Object.groupBy(inventory, (p) => p[field])).map(
        ([key, items]) => [key, items.length]
      )
    );
  return {
    currency: 'DZD',
    ...totals(active),
    monthly: Object.keys(months)
      .sort()
      .map((month) => ({ month, ...totals(months[month]) })),
    inventory: {
      total: inventory.length,
      byStatus: counts('status'),
      byType: counts('type'),
      byCity: counts('city'),
      byPurpose: counts('purpose'),
    },
  };
}

router.get('/analytics', validate(range, 'query'), async (req, res) => {
  res.json(financialAnalytics(await readStore(), req.input));
});

export default router;
