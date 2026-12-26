const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const rateLimit = require('../middleware/rateLimit');

const router = express.Router();

const loginLimit = rateLimit({
  limit: 10,
  windowMs: 15 * 60000,
  message: 'Too many login attempts. Please try again in 15 minutes.',
});

// POST /api/admin/login
router.post('/login', loginLimit, async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required' });
  }

  const { rows } = await pool.query(
    'SELECT id, full_name, email, password_hash FROM admins WHERE LOWER(email) = LOWER($1)',
    [email.trim()]
  );
  const admin = rows[0];

  // Same message in both cases, so nobody can find out which emails exist
  if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
    return res.status(401).json({ success: false, message: 'Wrong email or password' });
  }

  req.admin = { id: admin.id, email: admin.email };
  const token = jwt.sign({ id: admin.id, email: admin.email }, process.env.JWT_SECRET, {
    expiresIn: '8h',
  });
  res.json({
    success: true,
    data: { token, admin: { id: admin.id, full_name: admin.full_name, email: admin.email } },
  });
});

module.exports = router;
