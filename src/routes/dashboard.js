// Everything the admin dashboard needs. Mount it BEFORE the public routes:
//   app.use('/api', require('./routes/dashboard'));
const express = require('express');
const pool = require('../config/db');
const verifyAdmin = require('../middleware/verifyAdmin');
const { UPLOAD_DIR, receiveImages, saveImages, removeImages } = require('../middleware/upload');

const router = express.Router();

const MAX_INT = 2147483647;
const CATEGORIES = ['house', 'apartment', 'villa', 'land', 'commercial'];
const RENT_PERIODS = ['daily', 'monthly', 'yearly'];
const STATUSES = ['available', 'pending', 'sold', 'rented'];
const INQUIRY_STATUSES = ['new', 'contacted', 'closed'];

const ADMIN_COLUMNS = `
  id, title, description, listing_type, rent_period, property_category,
  price::float8 AS price, profit_amount::float8 AS profit_amount,
  bedrooms, bathrooms, area_sqm::float8 AS area_sqm, location, images, features, status,
  latitude::float8 AS latitude, longitude::float8 AS longitude`;

const fail = (res, code, message) => res.status(code).json({ success: false, message });

router.param('id', (req, res, next, value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) return fail(res, 400, 'Invalid id');
  next();
});

// ---------- Photos (public) ----------
router.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    setHeaders: (res) => res.set('Cross-Origin-Resource-Policy', 'cross-origin'),
  })
);

// ---------- Properties ----------
// Visitors (no token) go on to the public route; admins get every status and the profit
router.get(
  '/properties',
  (req, res, next) => (req.headers.authorization ? next() : next('router')),
  verifyAdmin,
  async (req, res) => {
    const { rows } = await pool.query(`SELECT ${ADMIN_COLUMNS} FROM properties ORDER BY id DESC`);
    res.json({ success: true, count: rows.length, data: rows });
  }
);

// Reads and checks the form. Returns { error } or { property }
function readProperty(body = {}) {
  const text = (name) => (typeof body[name] === 'string' ? body[name].trim() : '');
  const number = (name, fallback) =>
    body[name] === undefined || body[name] === null || body[name] === ''
      ? fallback
      : Number(body[name]);

  const p = {
    title: text('title'),
    description: text('description'),
    listing_type: text('listing_type'),
    rent_period: text('rent_period') || null,
    property_category: text('property_category'),
    price: number('price', NaN),
    profit_amount: number('profit_amount', 0),
    bedrooms: number('bedrooms', 0),
    bathrooms: number('bathrooms', 0),
    area_sqm: number('area_sqm', NaN),
    location: text('location'),
    features: [body.features ?? []]
      .flat()
      .map((f) => String(f).trim())
      .filter(Boolean),
    status: text('status') || 'available',
    latitude: number('latitude', null),
    longitude: number('longitude', null),
  };
  p.coordinates_verified = p.latitude !== null && p.longitude !== null;

  const money = (n) => Number.isFinite(n) && n >= 0 && n < 1e10;
  const count = (n) => Number.isInteger(n) && n >= 0 && n <= 1000;

  if (!p.title || p.title.length > 200) return { error: 'Title is required (at most 200 characters)' };
  if (!p.location || p.location.length > 120) return { error: 'Location is required (at most 120 characters)' };
  if (!p.description) return { error: 'Description is required' };
  if (!['sale', 'rent'].includes(p.listing_type)) return { error: 'Listing type must be sale or rent' };
  if (!CATEGORIES.includes(p.property_category)) return { error: 'Unknown property category' };
  if (!STATUSES.includes(p.status)) return { error: 'Unknown status' };
  if (!money(p.price)) return { error: 'Price must be a positive number' };
  if (!money(p.profit_amount)) return { error: 'Profit must be a positive number' };
  if (!count(p.bedrooms) || !count(p.bathrooms)) return { error: 'Bedrooms and bathrooms must be whole numbers' };
  if (!(p.area_sqm >= 0.01 && p.area_sqm < 1e8)) return { error: 'Area must be greater than 0' };

  if ((p.latitude === null) !== (p.longitude === null)) return { error: 'Choose the position on the map again' };
  if (p.coordinates_verified && !(Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180)) {
    return { error: 'Invalid position on the map' };
  }

  if (p.listing_type === 'sale') {
    p.rent_period = null;
    if (p.status === 'rented') return { error: 'A property for sale cannot be "rented"' };
  } else {
    if (!RENT_PERIODS.includes(p.rent_period)) return { error: 'Rent period must be daily, monthly or yearly' };
    if (p.status === 'sold') return { error: 'A property for rent cannot be "sold"' };
  }
  return { property: p };
}

const COLUMNS = [
  'title', 'description', 'listing_type', 'rent_period', 'property_category', 'price',
  'profit_amount', 'bedrooms', 'bathrooms', 'area_sqm', 'location', 'features', 'status',
  'latitude', 'longitude', 'coordinates_verified',
];

const isClosed = (p) => p.status === 'sold' || p.status === 'rented';
const earned = (p) => (p && isClosed(p) ? Number(p.profit_amount) : 0);

// Keeps today's profit up to date when a deal is closed, reopened or changed
async function addDailyProfit(client, change) {
  if (!change) return;
  await client.query(
    `INSERT INTO analytics (record_date, daily_profit)
     VALUES (CURRENT_DATE, GREATEST(0, $1::numeric))
     ON CONFLICT (record_date)
     DO UPDATE SET daily_profit = GREATEST(0, COALESCE(analytics.daily_profit, 0) + $1::numeric)`,
    [change]
  );
}

async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Set PUBLIC_API_URL in .env when the API is online (example: https://api.example.com)
function imageUrls(req, names) {
  const base = process.env.PUBLIC_API_URL || `${req.protocol}://${req.get('host')}`;
  return names.map((name) => `${base.replace(/\/$/, '')}/api/uploads/${name}`);
}

async function storeImages(req, res) {
  try {
    return imageUrls(req, await saveImages(req.files));
  } catch (err) {
    if (err.status !== 400) throw err;
    fail(res, 400, err.message);
    return null;
  }
}

router.post('/properties', verifyAdmin, receiveImages, async (req, res) => {
  const { error, property } = readProperty(req.body);
  if (error) return fail(res, 400, error);
  const images = await storeImages(req, res);
  if (!images) return;

  try {
    const saved = await transaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO properties (${COLUMNS.join(', ')}, images)
         VALUES (${[...COLUMNS, 'images'].map((_, i) => `$${i + 1}`).join(', ')})
         RETURNING ${ADMIN_COLUMNS}`,
        [...COLUMNS.map((c) => property[c]), images]
      );
      await addDailyProfit(client, earned(property));
      return rows[0];
    });
    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    await removeImages(images);
    throw err;
  }
});

// New photos replace the old ones; without new photos the old ones stay
router.put('/properties/:id', verifyAdmin, receiveImages, async (req, res) => {
  const { error, property } = readProperty(req.body);
  if (error) return fail(res, 400, error);
  const images = await storeImages(req, res);
  if (!images) return;

  let result;
  try {
    result = await transaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM properties WHERE id = $1 FOR UPDATE', [
        req.params.id,
      ]);
      if (!rows[0]) return null;
      const updated = await client.query(
        `UPDATE properties
         SET ${COLUMNS.map((c, i) => `${c} = $${i + 1}`).join(', ')}, images = $${COLUMNS.length + 1}
         WHERE id = $${COLUMNS.length + 2}
         RETURNING ${ADMIN_COLUMNS}`,
        [...COLUMNS.map((c) => property[c]), images.length ? images : rows[0].images, req.params.id]
      );
      await addDailyProfit(client, earned(property) - earned(rows[0]));
      return { before: rows[0], after: updated.rows[0] };
    });
  } catch (err) {
    await removeImages(images);
    throw err;
  }
  if (!result) {
    await removeImages(images);
    return fail(res, 404, 'Property not found');
  }
  if (images.length) await removeImages(result.before.images);
  res.json({ success: true, data: result.after });
});

// The property's inquiries are deleted too (ON DELETE CASCADE)
router.delete('/properties/:id', verifyAdmin, async (req, res) => {
  const deleted = await transaction(async (client) => {
    const { rows } = await client.query('DELETE FROM properties WHERE id = $1 RETURNING *', [
      req.params.id,
    ]);
    if (rows[0]) await addDailyProfit(client, -earned(rows[0]));
    return rows[0];
  });
  if (!deleted) return fail(res, 404, 'Property not found');
  await removeImages(deleted.images);
  res.json({ success: true, data: { id: deleted.id } });
});

// ---------- Inquiries ----------
router.get('/inquiries', verifyAdmin, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT i.id, i.property_id, p.title AS property_title, i.client_name, i.client_email,
            i.client_phone, i.inquiry_type, i.preferred_date::text AS preferred_date,
            i.message, i.status, i.created_at
     FROM inquiries i
     LEFT JOIN properties p ON p.id = i.property_id
     ORDER BY i.id DESC`
  );
  res.json({ success: true, count: rows.length, data: rows });
});

router.patch('/inquiries/:id', verifyAdmin, async (req, res) => {
  const { status } = req.body || {};
  if (!INQUIRY_STATUSES.includes(status)) {
    return fail(res, 400, `status must be one of: ${INQUIRY_STATUSES.join(', ')}`);
  }
  const { rows } = await pool.query(
    'UPDATE inquiries SET status = $1 WHERE id = $2 RETURNING id, status',
    [status, req.params.id]
  );
  if (!rows[0]) return fail(res, 404, 'Inquiry not found');
  res.json({ success: true, data: rows[0] });
});

// ---------- Statistics ----------
router.get('/admin/stats', verifyAdmin, async (req, res) => {
  const [summary, daily, admins] = await Promise.all([
    pool.query(
      `SELECT
         COALESCE(SUM(profit_amount) FILTER (WHERE status IN ('sold', 'rented')), 0)::float8 AS total_profit,
         COUNT(*) FILTER (WHERE status = 'available')::int AS active_listings,
         COUNT(*) FILTER (WHERE status IN ('sold', 'rented'))::int AS closed_deals,
         (SELECT COUNT(*)::int FROM inquiries WHERE status = 'new') AS pending_inquiries
       FROM properties`
    ),
    pool.query(
      `SELECT record_date::text AS record_date, total_visitors, property_views,
              inquiries_received, daily_profit::float8 AS daily_profit
       FROM analytics
       WHERE record_date > CURRENT_DATE - 30
       ORDER BY record_date`
    ),
    pool.query('SELECT id, full_name, email, created_at FROM admins ORDER BY id'),
  ]);
  res.json({
    success: true,
    data: { summary: summary.rows[0], daily: daily.rows, admins: admins.rows },
  });
});

module.exports = router;
