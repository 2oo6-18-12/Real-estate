const express = require('express');
const pool = require('../config/db');

const router = express.Router();

const MAX_INT = 2147483647;

const PUBLIC_COLUMNS = `
  id, title, description, listing_type, rent_period, property_category,
  price::float8 AS price, bedrooms, bathrooms, area_sqm::float8 AS area_sqm,
  location, images, features, status,
  latitude::float8 AS latitude, longitude::float8 AS longitude`;

router.get('/', async (req, res) => {
  const { type, category, minPrice, maxPrice, beds, location } = req.query;

  const conditions = ["status = 'available'"];
  const values = [];

  const addFilter = (sql, value) => {
    values.push(value);
    conditions.push(sql.replaceAll('?', `$${values.length}`));
  };

  for (const [name, val] of Object.entries({ minPrice, maxPrice, beds })) {
    if (
      val !== undefined &&
      (typeof val !== 'string' || !val.trim() || !Number.isFinite(Number(val)) || Number(val) < 0)
    ) {
      return res.status(400).json({ success: false, message: `${name} must be a number` });
    }
  }
  if (beds && (!Number.isInteger(Number(beds)) || Number(beds) < 0 || Number(beds) > MAX_INT)) {
    return res.status(400).json({ success: false, message: 'beds must be a whole number' });
  }

  if (type) addFilter('listing_type = ?', type);
  if (category) addFilter('property_category = ?', category);
  if (minPrice) addFilter('price >= ?', Number(minPrice));
  if (maxPrice) addFilter('price <= ?', Number(maxPrice));
  if (beds) addFilter('bedrooms >= ?', Number(beds));
  if (location) addFilter('(location ILIKE ? OR title ILIKE ?)', `%${location}%`);

  const { page = '1', limit, sort = 'newest', period } = req.query;
  const order = {
    newest: 'id DESC',
    'price-asc': 'price ASC, id DESC',
    'price-desc': 'price DESC, id DESC',
  };
  if (
    Object.values(req.query).some((v) => typeof v !== 'string') ||
    !Object.hasOwn(order, sort) ||
    !/^[1-9][0-9]{0,5}$/.test(page) ||
    (limit !== undefined && (!/^[1-9][0-9]{0,2}$/.test(limit) || Number(limit) > 100)) ||
    (type && !['sale', 'rent'].includes(type)) ||
    (period && !['daily', 'monthly', 'yearly'].includes(period)) ||
    (category && !['apartment', 'house', 'villa', 'commercial', 'land'].includes(category)) ||
    Number(minPrice) > Number(maxPrice)
  )
    return res.status(400).json({ success: false, message: 'Invalid filters or pagination' });
  if (period) addFilter('rent_period = ?', period);
  const where = conditions.join(' AND ');
  const pagination = limit
    ? ' LIMIT ' + Number(limit) + ' OFFSET ' + (Number(page) - 1) * Number(limit)
    : '';
  const sql = `
    SELECT ${PUBLIC_COLUMNS}
    FROM properties
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${order[sort]}${pagination}`;

  const { rows } = await pool.query(sql, values);
  const total = limit
    ? (await pool.query('SELECT COUNT(*)::int AS n FROM properties WHERE ' + where, values)).rows[0].n
    : rows.length;
  res.json({ success: true, total, page: Number(page), count: rows.length, data: rows });
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0 || id > MAX_INT) {
    return res.status(400).json({ success: false, message: 'Invalid property id' });
  }

  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS} FROM properties WHERE id = $1 AND status = 'available'`,
    [id],
  );

  if (rows.length === 0) {
    return res.status(404).json({ success: false, message: 'Property not found' });
  }

  pool
    .query(
      `INSERT INTO analytics (record_date, property_views)
       VALUES (CURRENT_DATE, 1)
       ON CONFLICT (record_date)
       DO UPDATE SET property_views = COALESCE(analytics.property_views, 0) + 1`,
    )
    .catch((err) => console.error('Could not count the view:', err.message));

  res.json({ success: true, data: rows[0] });
});

module.exports = router;
