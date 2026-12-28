const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const rateLimit = require('../middleware/rateLimit');

const { randomUUID } = require('node:crypto');
const verifyAdmin = require('../middleware/verifyAdmin');
const { z } = require('zod');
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
    [email.trim()],
  );
  const admin = rows[0];

  // Same message in both cases, so nobody can find out which emails exist
  if (
    rows.length !== 1 ||
    Buffer.byteLength(password) > 72 ||
    !(await bcrypt.compare(password, admin.password_hash))
  ) {
    return res.status(401).json({ success: false, message: 'Wrong email or password' });
  }

  req.admin = { id: admin.id, email: admin.email };
  const id = randomUUID();
  await pool.query('DELETE FROM admin_sessions WHERE expires_at<=now()');
  await pool.query("INSERT INTO admin_sessions VALUES($1,$2,now()+interval '8 hours')", [id, admin.id]);
  const token = jwt.sign({ id: admin.id, email: admin.email }, process.env.JWT_SECRET, {
    jwtid: id,
    expiresIn: '8h',
  });
  res.json({
    success: true,
    data: { token, admin: { id: admin.id, full_name: admin.full_name, email: admin.email } },
  });
});

router.post('/logout', verifyAdmin, async (req, res) => {
  await pool.query('DELETE FROM admin_sessions WHERE id=$1', [req.admin.jti]);
  res.json({ success: true });
});
const account = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(150).toLowerCase(),
  password: z
    .string()
    .min(15)
    .refine((v) => Buffer.byteLength(v) <= 72),
});
router.post('/accounts', verifyAdmin, async (req, res) => {
  const parsed = account.safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({
        success: false,
        message: 'Enter a name, email and password of 15 or more characters, up to 72 bytes.',
      });
  const { name, email, password } = parsed.data;
  const hash = await bcrypt.hash(password, 12);
  const result = await pool.query(
    'INSERT INTO admins(full_name,email,password_hash) SELECT $1,$2::text,$3 WHERE NOT EXISTS(SELECT FROM admins WHERE lower(email)=$2::text) RETURNING id',
    [name, email, hash],
  );
  if (!result.rowCount) return res.status(409).json({ success: false, message: 'Email already in use' });
  res.status(201).json({ success: true });
});
router.delete('/accounts/:id', verifyAdmin, async (req, res) => {
  if (!/^[1-9][0-9]{0,9}$/.test(req.params.id) || Number(req.params.id) === req.admin.id)
    return res.status(400).json({ success: false, message: 'Choose another administrator' });
  const result = await pool.query('DELETE FROM admins WHERE id::text=$1', [req.params.id]);
  if (!result.rowCount) return res.status(404).json({ success: false, message: 'Account unavailable' });
  res.json({ success: true });
});
module.exports = router;
