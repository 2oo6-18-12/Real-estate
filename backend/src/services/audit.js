import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pool } from './postgres.js';
import { directory } from './store.js';
const file = join(directory, 'audit.ndjson');
export async function record(event) {
  if (pool) await pool.query('INSERT INTO he_audit(event) VALUES($1)', [event]);
  else {
    mkdirSync(directory, { recursive: true });
    appendFileSync(file, JSON.stringify({ at: new Date(), ...event }) + '\n', {
      mode: 0o600,
    });
  }
}
export async function recent() {
  if (pool)
    return (
      await pool.query(
        'SELECT at,event FROM he_audit ORDER BY id DESC LIMIT 100'
      )
    ).rows.map((r) => ({ at: r.at, ...r.event }));
  try {
    return readFileSync(file, 'utf8')
      .trim()
      .split('\n')
      .slice(-100)
      .reverse()
      .map(JSON.parse);
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}
export function audit(req, res, next) {
  res.once('finish', () => {
    const path = req.originalUrl.split('?')[0];
    if (
      !path.startsWith('/api/admin/') ||
      (req.method === 'GET' && res.statusCode < 400)
    )
      return;
    const resource = path
      .split('/')
      .slice(3, 5)
      .map((v) =>
        /^[0-9a-f-]{36}$/.test(v) ||
        [
          'auth',
          'login',
          'me',
          'logout',
          'finance',
          'entries',
          'properties',
          'security',
          'insights',
          'valuation',
        ].includes(v)
          ? v
          : 'other'
      )
      .join('/');
    record({
      resource,
      method: req.method,
      status: res.statusCode,
      actor: req.admin?.email ?? null,
    }).catch(() => console.error('Audit write failed'));
  });
  next();
}
