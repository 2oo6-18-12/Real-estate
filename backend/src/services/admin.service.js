import bcrypt from 'bcryptjs';
import { pool } from './postgres.js';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export function validEmail(email) {
  return (
    typeof email === 'string' &&
    email.length <= 254 &&
    /^[a-z0-9._+%-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)
  );
}

export async function createAccount(email, password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 64, options);
  return { email, salt, hash: hash.toString('hex') };
}

function loadAccounts() {
  try {
    const accounts = JSON.parse(process.env.ADMIN_ACCOUNTS || '[]');
    if (
      Array.isArray(accounts) &&
      accounts.every(
        (a) =>
          validEmail(a.email) &&
          /^[a-f0-9]{32}$/.test(a.salt) &&
          /^[a-f0-9]{128}$/.test(a.hash)
      )
    )
      return accounts;
  } catch {
    // Never include the raw configuration in logs.
  }
  console.error('Invalid ADMIN_ACCOUNTS configuration. Admin login disabled.');
  return [];
}

let accounts;

export async function authenticate(email, password) {
  if (pool) {
    const { rows } = await pool.query(
      'SELECT email,password_hash FROM public.admins WHERE lower(email)=lower($1) LIMIT 2',
      [email]
    );
    if (rows.length) {
      if (rows.length !== 1 || !/^\$2[aby]\$/.test(rows[0].password_hash))
        return null;
      return (await bcrypt.compare(password, rows[0].password_hash))
        ? { email: rows[0].email, role: 'admin' }
        : null;
    }
    return null;
  }
  accounts ??= loadAccounts();
  if (!accounts.length) return null;
  const account = accounts.find(
    (a) => a.email.toLowerCase() === email.toLowerCase()
  );
  // Perform the same password work for unknown email addresses.
  const { salt, hash } = account ?? accounts[0];
  const candidate = await derive(password, salt, 64, options);
  if (!timingSafeEqual(candidate, Buffer.from(hash, 'hex')) || !account)
    return null;
  return { email: account.email, role: 'admin' };
}
