const express = require('express');
const pool = require('../config/db');
const rateLimit = require('../middleware/rateLimit');
const { rank, readNumbers } = require('../services/search');

const router = express.Router();

const CATEGORIES = ['house', 'apartment', 'villa', 'land', 'commercial'];
const INSTRUCTION =
  'Extract real estate search filters as JSON. Optional keys: city (Latin spelling), budget (maximum price in DZD), rooms (minimum integer), type (apartment, villa, commercial, land, house), purpose (rent, sale). Omit unknown fields.';

async function askGemini(message) {
  const model = encodeURIComponent(process.env.GEMINI_MODEL || 'gemini-2.5-flash');
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      signal: AbortSignal.timeout(5000),
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: INSTRUCTION }] },
        contents: [{ parts: [{ text: message }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    }
  );
  if (!response.ok) throw new Error(`Gemini answered ${response.status}`);

  const answer = await response.json();
  const raw = JSON.parse(answer.candidates[0].content.parts[0].text);
  const filters = {};
  if (typeof raw.city === 'string' && raw.city.trim()) filters.city = raw.city.trim().toLowerCase();
  if (Number(raw.budget) > 0) filters.budget = Number(raw.budget);
  if (Number(raw.rooms) > 0) filters.rooms = Number(raw.rooms);
  if (CATEGORIES.includes(raw.type)) filters.type = raw.type;
  if (['rent', 'sale'].includes(raw.purpose)) filters.purpose = raw.purpose;
  return filters;
}

router.post(
  '/',
  rateLimit({ limit: 15, windowMs: 60000, message: 'Too many messages. Please wait a minute.' }),
  async (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 600) {
      return res
        .status(400)
        .json({ success: false, message: 'Write a message of at most 600 characters' });
    }

    let filters = readNumbers(message);
    let mode = 'local';
    if (process.env.GEMINI_API_KEY) {
      try {
        filters = await askGemini(message);
        mode = 'gemini';
      } catch (err) {
        console.error('Assistant uses the local search:', err.message);
      }
    }

    const { rows } = await pool.query(
      `SELECT id, title, description, listing_type, rent_period, property_category,
              price::float8 AS price, bedrooms, location, images, features
       FROM properties
       WHERE status = 'available'
       ORDER BY id DESC`
    );
    const matching = rows.filter(
      (row) =>
        (!filters.city || row.location.toLowerCase().includes(filters.city)) &&
        (!filters.type || row.property_category === filters.type) &&
        (!filters.purpose || row.listing_type === filters.purpose) &&
        (!filters.budget || row.price <= filters.budget) &&
        (!filters.rooms || row.bedrooms >= filters.rooms)
    );

    const { understood, exact, hits } = rank(matching, message);
    const hasFilters = Object.values(filters).some(Boolean);
    const results = hits.length || !hasFilters || (understood && mode === 'local') ? hits : matching;

    res.json({
      success: true,
      data: {
        mode,
        exact: exact || results !== hits,
        results: results.slice(0, 5).map(({ description, features, images, ...row }) => ({
          ...row,
          image: images?.[0] || null,
        })),
      },
    });
  }
);

module.exports = router;
