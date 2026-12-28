const fs = require('fs');
const path = require('path');
const pool = require('./db');
module.exports = async function migrate() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(727345)');
    await client.query(fs.readFileSync(path.join(__dirname, '../sql/schema.sql'), 'utf8'));
    const directory = path.join(__dirname, '../sql/migrations');
    for (const file of fs
      .readdirSync(directory)
      .filter((f) => f.endsWith('.sql'))
      .sort()) {
      await client.query(fs.readFileSync(path.join(directory, file), 'utf8'));
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};
