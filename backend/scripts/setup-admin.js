import 'dotenv/config';
import { input, password } from '@inquirer/prompts';
import bcrypt from 'bcryptjs';
import { pool } from '../src/services/postgres.js';
if (!pool) throw Error('DATABASE_URL is required');
try {
  const name = await input({message:'Full name', validate:s=>!!s.trim() && s.length<=100});
  const email = await input({message:'Email', validate:s=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length<=150});
  const secret = await password({message:'New password (15 characters minimum)', validate:s=>s.length>=15 && Buffer.byteLength(s)<=72});
  await pool.query('INSERT INTO admins(full_name,email,password_hash) VALUES($1,$2,$3)',[name.trim(),email.toLowerCase(),await bcrypt.hash(secret,12)]);
  console.log('Administrator created.');
} finally { await pool.end(); }
