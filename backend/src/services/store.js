import { pool, snapshot, persist } from './postgres.js';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

export const directory = resolve(
  process.env.ESTATE_DATA_DIR ||
    fileURLToPath(new URL('../../data/', import.meta.url))
);
const file = join(directory, 'estate.json');

const version = Symbol('version');
let revision = 0;
export function readStore() {
  if (pool) return snapshot();
  if (process.env.NODE_ENV === 'production' && !process.env.ESTATE_DATA_DIR) {
    throw new Error(
      'Local storage requires explicit configuration in production'
    );
  }
  try {
    return Object.assign(JSON.parse(readFileSync(file, 'utf8')), {
      [version]: revision,
    });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return { properties: [], entries: [], [version]: revision };
  }
}

// Keep each read-modify-write synchronous within this single development process.
export function saveStore(data) {
  if (pool) return persist(data);
  if (data[version] !== revision)
    throw Object.assign(new Error('Concurrent edit'), { status: 409 });
  mkdirSync(directory, { recursive: true });
  writeFileSync(file + '.tmp', JSON.stringify(data), { mode: 0o600 });
  renameSync(file + '.tmp', file);
  revision++;
}
