import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { pool } from '../src/services/postgres.js';
if (!pool) throw Error('Set DATABASE_URL first');
try {
  await pool.query(
    await readFile(new URL('../sql/integration.sql', import.meta.url), 'utf8')
  );
  console.log('Integration migration applied');
} finally {
  await pool.end();
}
