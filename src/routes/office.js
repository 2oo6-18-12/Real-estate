const { randomUUID } = require('crypto');
const express = require('express');
const pool = require('../config/db');
const verifyAdmin = require('../middleware/verifyAdmin');

const router = express.Router();

const fail = (res, code, message) => res.status(code).json({ success: false, message });
const city = (location) => String(location).split(',').pop().trim().toLowerCase();

router.get('/estimate', verifyAdmin, async (req, res) => {
  const { listing_type, rent_period, category, location, exclude } = req.query;
  const area = Number(req.query.area);
  const bedrooms = Number(req.query.bedrooms) || 0;
  if (!location || !(area > 0)) return fail(res, 400, 'Enter the location and the area first');

  const { rows } = await pool.query(
    `SELECT id, title, location, price::float8 AS price, area_sqm::float8 AS area, bedrooms
     FROM properties
     WHERE status = 'available' AND listing_type = $1 AND property_category = $2
       AND ($3::text IS NULL OR rent_period = $3)
       AND area_sqm BETWEEN $4::numeric * 0.5 AND $4::numeric * 1.5
       AND id <> $5`,
    [
      String(listing_type || ''),
      String(category || ''),
      listing_type === 'rent' ? String(rent_period || 'monthly') : null,
      area,
      Number.isInteger(Number(exclude)) ? Number(exclude) : 0,
    ],
  );

  const similar = rows
    .filter((row) => city(row.location) === city(location))
    .map((row) => ({
      ...row,
      distance: Math.abs(row.area / area - 1) + Math.abs(row.bedrooms - bedrooms) * 0.1,
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5);

  if (similar.length < 3) {
    return fail(
      res,
      422,
      `At least 3 similar available listings in the same city are needed. Found: ${similar.length}`,
    );
  }

  let sum = 0;
  let weights = 0;
  for (const row of similar) {
    const weight = 1 / (0.1 + row.distance);
    sum += (row.price / row.area) * weight;
    weights += weight;
  }
  res.json({
    success: true,
    data: { price: Math.round((sum / weights) * area), compared: similar.length },
  });
});

router.get('/expenses', verifyAdmin, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, amount::float8 AS amount, record->>'date' AS date, record->>'note' AS note,
            record->>'createdBy' AS created_by
     FROM he_finance
     WHERE record->>'kind' = 'expense' AND NOT (record ? 'voidedAt')
     ORDER BY record->>'date' DESC, record->>'createdAt' DESC`,
  );
  const total = rows.reduce((sum, row) => sum + Math.round(row.amount * 100), 0) / 100;
  res.json({ success: true, count: rows.length, data: { total, entries: rows } });
});

router.post('/expenses', verifyAdmin, async (req, res) => {
  const { date, note, requestId } = req.body || {};
  const amount = Math.round(Number(req.body?.amount) * 100) / 100;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date) : null;
  if (
    typeof req.body?.amount !== 'number' ||
    req.body.amount !== amount ||
    !(amount > 0) ||
    amount >= 1e12
  )
    return fail(res, 400, 'Amount must be greater than 0');
  if (!parsed || isNaN(parsed) || parsed.toISOString().slice(0, 10) !== date) {
    return fail(res, 400, 'Choose a valid date');
  }
  if (typeof note !== 'string' || !note.trim() || note.length > 200) {
    return fail(res, 400, 'Describe the expense in at most 200 characters');
  }

  if (requestId !== undefined && !require('zod').z.uuid().safeParse(requestId).success)
    return fail(res, 400, 'Invalid request identifier');
  const record = {
    requestId,
    kind: 'expense',
    amount,
    date,
    note: note.trim(),
    createdBy: req.admin.email,
    createdAt: new Date().toISOString(),
  };
  const id = randomUUID();
  await pool.query('INSERT INTO he_finance (id, record, amount) VALUES ($1, $2, $3)', [
    id,
    record,
    amount,
  ]);
  res.status(201).json({ success: true, data: { id, ...record } });
});

router.post('/expenses/:id/void', verifyAdmin, async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return fail(res, 400, 'Invalid id');
  const { rowCount } = await pool.query(
    `UPDATE he_finance
     SET record = record || jsonb_build_object('voidedAt', now(), 'voidedBy', $2::text)
     WHERE id::text = lower($1) AND record->>'kind'='expense' AND NOT (record ? 'voidedAt')`,
    [req.params.id, req.admin.email],
  );
  if (!rowCount) return fail(res, 404, 'Expense not found');
  res.json({ success: true });
});

router.get('/activity', verifyAdmin, async (req, res) => {
  const { rows } = await pool.query('SELECT id, at, event FROM he_audit ORDER BY id DESC LIMIT 100');
  res.json({
    success: true,
    count: rows.length,
    data: rows.map(({ id, at, event }) => ({ id, at, ...event })),
  });
});

module.exports = router;
