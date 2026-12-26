import express from 'express';
import { pool } from '../services/postgres.js';

const router = express.Router();

const PUBLIC_COLUMNS = `
  id, title, description, listing_type, rent_period, property_category,
  price::float8 AS price, bedrooms, bathrooms, area_sqm::float8 AS area_sqm,
  location, ARRAY(SELECT CASE WHEN img ~ '^[0-9a-f-]{36}$' THEN '/api/property-images/'||id||'/'||img ELSE img END FROM unnest(images) img) AS images, features, status, latitude::float8 AS latitude, longitude::float8 AS longitude, coordinates_verified`;

router.get('/', async (req, res) => {
  const { type, category, minPrice, maxPrice, beds, location } = req.query;

  const conditions = ["status = 'available'"];
  const values = [];

  const addFilter = (sql, value) => {
    values.push(value);
    conditions.push(sql.replaceAll('?', `$${values.length}`));
  };

  for (const [name, val] of Object.entries({ minPrice, maxPrice, beds })) {
    if (val !== undefined && isNaN(Number(val))) {
      return res
        .status(400)
        .json({ success: false, message: `${name} must be a number` });
    }
  }

  if (type) addFilter('listing_type = ?', type);
  if (category) addFilter('property_category = ?', category);
  if (minPrice) addFilter('price >= ?', Number(minPrice));
  if (maxPrice) addFilter('price <= ?', Number(maxPrice));
  if (beds) addFilter('bedrooms >= ?', Number(beds));
  if (location)
    addFilter('(location ILIKE ? OR title ILIKE ?)', `%${location}%`);

  const {page='1', limit, sort='newest'}=req.query;
  const order={newest:'id DESC','price-asc':'price ASC,id DESC','price-desc':'price DESC,id DESC'};
  if (!Object.hasOwn(order,sort) || !/^[1-9][0-9]{0,5}$/.test(page) || (limit!==undefined && (!/^[1-9][0-9]{0,2}$/.test(limit)||Number(limit)>100))) return res.status(400).json({error:'Invalid pagination or sort'});
  const pagination=limit===undefined?'':' LIMIT '+Number(limit)+' OFFSET '+((Number(page)-1)*Number(limit));
  const sql = `
    SELECT ${PUBLIC_COLUMNS}
    FROM properties
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${order[sort]}${pagination}`;

  const { rows } = await pool.query(sql, values);
  res.json({ success: true, count: rows.length, data: rows });
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res
      .status(400)
      .json({ success: false, message: 'Invalid property id' });
  }

  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS} FROM properties WHERE id = $1 AND status = 'available'`,
    [id]
  );

  if (rows.length === 0) {
    return res
      .status(404)
      .json({ success: false, message: 'Property not found' });
  }
  res.json({ success: true, data: rows[0] });
});

export default router;
