import express from 'express';
import { pool } from '../services/postgres.js';

const router = express.Router();

const INQUIRY_TYPES = ['visit', 'info', 'general'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/', async (req, res) => {
  const {
    property_id,
    client_name,
    client_email,
    client_phone,
    inquiry_type,
    preferred_date,
    message,
  } = req.body || {};

  if (
    [client_name, client_email, client_phone, message, preferred_date].some(
      (v) => v != null && typeof v !== 'string'
    )
  )
    return res.status(400).json({ error: 'Invalid inquiry' });
  const errors = [];

  if(client_name?.length>100 || client_phone?.length>30 || client_email?.length>150 || message?.length>5000) errors.push('Contact details exceed the permitted length');
  if (!client_name?.trim()) errors.push('client_name is required');
  if (!client_email?.trim() || !EMAIL_REGEX.test(client_email.trim()))
    errors.push('A valid client_email is required');
  if (!client_phone?.trim()) errors.push('client_phone is required');
  if (!INQUIRY_TYPES.includes(inquiry_type))
    errors.push(`inquiry_type must be one of: ${INQUIRY_TYPES.join(', ')}`);

  let propertyId = null;
  if (inquiry_type === 'general') {
    if (property_id != null)
      errors.push('general inquiries must not include property_id');
  } else if (inquiry_type) {
    propertyId = Number(property_id);
    if (!Number.isInteger(propertyId) || propertyId <= 0)
      errors.push(
        'A valid property_id is required for visit and info inquiries'
      );
  }

  if (preferred_date) {
    const date = new Date(preferred_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (isNaN(date))
      errors.push('preferred_date must be a valid date (YYYY-MM-DD)');
    else if (date < today) errors.push('preferred_date cannot be in the past');
  }

  const finalMessage =
    message?.trim() || (inquiry_type === 'visit' ? 'Visit request' : '');
  if (!finalMessage) errors.push('message is required');

  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: errors[0], errors });
  }

  if (propertyId) {
    const { rowCount } = await pool.query(
      "SELECT 1 FROM properties WHERE id = $1 AND status='available'",
      [propertyId]
    );
    if (rowCount === 0) {
      return res
        .status(404)
        .json({ success: false, message: 'Property not found' });
    }
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `INSERT INTO inquiries
         (property_id, client_name, client_email, client_phone,
          inquiry_type, preferred_date, message)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, property_id, inquiry_type, status, created_at`,
      [
        propertyId,
        client_name.trim(),
        client_email.trim().toLowerCase(),
        client_phone.trim(),
        inquiry_type,
        preferred_date || null,
        finalMessage,
      ]
    );

    await client.query(
      `INSERT INTO analytics (record_date, inquiries_received)
       VALUES (CURRENT_DATE, 1)
       ON CONFLICT (record_date)
       DO UPDATE SET inquiries_received = analytics.inquiries_received + 1`
    );

    await client.query('COMMIT');
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

export default router;
