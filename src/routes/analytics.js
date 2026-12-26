const express = require('express');
const pool = require('../config/db');

const router = express.Router();

router.post('/visit', async (req, res) => {
  await pool.query(
    `INSERT INTO analytics (record_date, total_visitors)
     VALUES (CURRENT_DATE, 1)
     ON CONFLICT (record_date)
     DO UPDATE SET total_visitors = COALESCE(analytics.total_visitors, 0) + 1`
  );
  res.status(201).json({ success: true });
});

module.exports = router;
