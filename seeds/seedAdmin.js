require('dotenv').config();
const pool = require('../src/config/db');
const bcrypt = require('bcrypt');

async function seedAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (
    !require('zod').z.email().max(150).safeParse(ADMIN_EMAIL).success ||
    !ADMIN_PASSWORD ||
    ADMIN_PASSWORD.length < 15 ||
    Buffer.byteLength(ADMIN_PASSWORD) > 72
  ) {
    console.error('Supply ADMIN_EMAIL and a password of at least 15 characters and at most 72 bytes');
    process.exit(1);
  }
  try {
    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 10);
    const result = await pool.query(
      `INSERT INTO admins (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, full_name, email`,
      ['Horizon Admin', ADMIN_EMAIL.toLowerCase(), hashedPassword],
    );
    if (result.rowCount > 0) {
      console.log('Admin account seeded:', result.rows[0]);
    } else {
      console.log('Admin account already exists');
    }
  } catch (error) {
    process.exitCode = 1;
    console.error('Error seeding admin:', error.code);
  } finally {
    await pool.end();
  }
}

seedAdmin();
