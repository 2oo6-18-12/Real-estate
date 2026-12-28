const express = require('express');
const pool = require('../config/db');

const router = express.Router();

const INQUIRY_TYPES = ['visit', 'info', 'general'];
const MAX_INT = 2147483647;
const MAX_LENGTH = { client_name: 100, client_email: 150, client_phone: 30 };
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


router.post('/',require('../middleware/rateLimit')({limit:20,windowMs:60000,message:'Please wait before sending more inquiries'}), async (req, res) => {
  const {
    property_id,
    client_name,
    client_email,
    client_phone,
    inquiry_type,
    preferred_date,
    message,
  } = req.body || {};


  const errors = [];

  const textFields = { client_name, client_email, client_phone, preferred_date, message };
  for (const [name, val] of Object.entries(textFields)) {
    if (val != null && typeof val !== 'string') errors.push(`${name} must be text`);
    else if (MAX_LENGTH[name] && val?.trim().length > MAX_LENGTH[name])
      errors.push(`${name} must be at most ${MAX_LENGTH[name]} characters`);
  }
  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: errors[0], errors });
  }

  if (!client_name?.trim()) errors.push('client_name is required');
  if (!client_email?.trim() || !EMAIL_REGEX.test(client_email.trim()))
    errors.push('A valid client_email is required');
  if (!client_phone?.trim()) errors.push('client_phone is required');
  if (!INQUIRY_TYPES.includes(inquiry_type))
    errors.push(`inquiry_type must be one of: ${INQUIRY_TYPES.join(', ')}`);


  let propertyId = null;
  if (inquiry_type === 'general') {
    if (property_id != null) errors.push('general inquiries must not include property_id');
  } else if (inquiry_type) {
    propertyId = Number(property_id);
    if (!Number.isInteger(propertyId) || propertyId <= 0 || propertyId > MAX_INT)
      errors.push('A valid property_id is required for visit and info inquiries');
  }

  
  if (preferred_date) {
    const date = new Date(preferred_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isReal =
      /^\d{4}-\d{2}-\d{2}$/.test(preferred_date) &&
      !isNaN(date) &&
      date.toISOString().slice(0, 10) === preferred_date;
    if (!isReal) errors.push('preferred_date must be a valid date (YYYY-MM-DD)');
    else if (date < today) errors.push('preferred_date cannot be in the past');
  }

  const finalMessage =
    message?.trim() || (inquiry_type === 'visit' ? 'Visit request' : '');
  if (!finalMessage) errors.push('message is required');

  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: errors[0], errors });
  }

 
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (propertyId) {
      const found = await client.query("SELECT 1 FROM properties WHERE id=$1 AND status='available' FOR SHARE",[propertyId]);
      if (!found.rowCount) {
        await client.query('ROLLBACK');
        return res.status(404).json({success:false,message:'Listing unavailable'});
      }
    }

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

module.exports = router;